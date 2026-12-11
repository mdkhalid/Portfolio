const { Server } = require('socket.io');
const ChatSession = require('../models/ChatSession');
const { verifyJwt } = require('../middleware/auth');
const Admin = require('../models/Admin');

const MAX_ACTIVE = 3;

/**
 * Wrap an async socket handler so no DB/save failure inside a handler can
 * produce an unhandled rejection or kill the connection loop. Errors are
 * logged centrally and, when the client can receive events, reported.
 */
function safeHandler(socket, name, fn) {
  return async (...args) => {
    try {
      await fn(...args);
    } catch (err) {
      console.error(`[socket:${name}]`, err?.message || err);
      try {
        socket.emit('chat:error', { message: 'Something went wrong. Please try again.' });
      } catch {
        // socket already gone
      }
    }
  };
}

// Visitor identity helpers: every concurrent visitor gets a distinct,
// human-readable label in the admin UI even when they skip their name.
const cleanName = (raw) => String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 50);
const codeFromVisitorId = (visitorId) =>
  String(visitorId || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'XXXXXX';
const displayNameFor = (session) => {
  const n = cleanName(session?.visitorName);
  return n && n.toLowerCase() !== 'guest' ? n : `Guest-${codeFromVisitorId(session?.visitorId)}`;
};
const cleanPagePath = (raw) => {
  const p = String(raw || '').trim();
  return p.startsWith('/') ? p.slice(0, 200) : '';
};

function setupSocket(server, onIO) {
  const parseList = (val) =>
    (val || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const allowedOrigins = parseList(process.env.CLIENT_URL);
  const defaults = ['http://localhost:5173', 'http://127.0.0.1:5173'];
  const merged = [...new Set([...defaults, ...allowedOrigins])];
  const origins = process.env.NODE_ENV === 'production' ? allowedOrigins : merged;

  const io = new Server(server, {
    cors: { origin: origins, methods: ['GET', 'POST'], credentials: true },
  });

  // Hand the Socket.io instance to the worker for live apply progress.
  if (onIO) onIO(io);

  // Any waiting/active sessions from a previous process are unreachable (their
  // sockets died with it) — close them so they don't block the 3 chat slots.
  ChatSession.updateMany(
    { status: { $in: ['active', 'waiting'] } },
    {
      $set: { status: 'closed', endedAt: new Date(), socketId: '' },
      $push: { messages: { role: 'system', content: 'Chat session ended (server restarted)', timestamp: new Date() } },
    }
  ).then((r) => { if (r.modifiedCount) console.log(`[socket] closed ${r.modifiedCount} stale chat session(s) from previous run`); })
    .catch((e) => console.error('[socket] stale session cleanup failed:', e.message));

  let adminConnected = false;
  let adminCount = 0;

  io.on('connection', async (socket) => {
    const role = socket.handshake.auth?.role || socket.handshake.query?.role || 'visitor';
    // Guard against poisoned persisted IDs (older clients could store the
    // literal string "undefined", collapsing every visitor into one session).
    const rawVid = String(socket.handshake.query?.visitorId || '').trim();
    const visitorId = (!rawVid || rawVid === 'undefined' || rawVid === 'null') ? socket.id : rawVid.slice(0, 100);

    if (role === 'admin') {
      // Admin connections must present a valid JWT (same token used for the REST admin API)
      const token = socket.handshake.auth?.token;
      const decoded = verifyJwt(token);
      if (!decoded) {
        socket.emit('auth_error', { error: 'Unauthorized' });
        socket.disconnect(true);
        return;
      }
      const admin = await Admin.findById(decoded.id).select('tokenVersion').lean().catch(() => null);
      if (!admin || (admin.tokenVersion || 0) !== (decoded.tv || 0)) {
        socket.emit('auth_error', { error: 'Unauthorized' });
        socket.disconnect(true);
        return;
      }
      socket.data.adminId = decoded.id;
      socket.join('admin-room');
      adminCount++;
      if (!adminConnected) {
        adminConnected = true;
        io.emit('admin:availability', { available: true });
      }
      broadcastState(io);
      setupAdminHandlers(io, socket);
      return;
    }

    // Visitor connection
    socket.data.role = 'visitor';
    socket.data.visitorId = visitorId;
    setupVisitorHandlers(io, socket);
  });

  // Track admin disconnect
  io.of('/').adapter.on('leave-room', (room, id) => {
    if (room === 'admin-room') {
      adminCount = Math.max(0, adminCount - 1);
      if (adminCount === 0 && adminConnected) {
        adminConnected = false;
        io.emit('admin:availability', { available: false });
      }
    }
  });
}

function setupVisitorHandlers(io, socket) {
  const { visitorId } = socket.data;

  socket.on('visitor:join', safeHandler(socket, 'visitor:join', async (data) => {
    const name = cleanName(data?.name);
    const pagePath = cleanPagePath(data?.pagePath);

    const existing = await ChatSession.findOne({ visitorId, status: { $in: ['waiting', 'active'] } });
    if (existing) {
      existing.socketId = socket.id;
      if (name) existing.visitorName = name;
      if (pagePath) existing.metadata = { ...(existing.metadata || {}), pagePath };
      await existing.save();
      socket.data.sessionId = existing._id.toString();
      socket.emit('chat:status', { status: existing.status, queuePosition: existing.queuePosition, sessionId: existing._id, adminAvailable: true, displayName: displayNameFor(existing), code: codeFromVisitorId(visitorId) });
      if (existing.messages?.length) socket.emit('chat:history', existing.messages);
      broadcastState(io);
      return;
    }

    // Check if admin is available
    const adminSockets = await io.in('admin-room').fetchSockets();
    if (adminSockets.length === 0) {
      socket.emit('chat:status', { status: 'unavailable', message: 'Admin is not available to chat right now. Please try again later.' });
      return;
    }

    const activeCount = await ChatSession.countDocuments({ status: 'active' });
    const isActive = activeCount < MAX_ACTIVE;

    const session = await ChatSession.create({
      visitorId,
      visitorName: name || 'Guest',
      metadata: pagePath ? { pagePath } : {},
      socketId: socket.id,
      status: isActive ? 'active' : 'waiting',
      queuePosition: isActive ? 0 : (await ChatSession.countDocuments({ status: 'waiting' })) + 1,
      startedAt: isActive ? new Date() : undefined,
    });
    socket.data.sessionId = session._id.toString();

    socket.emit('chat:status', { status: session.status, queuePosition: session.queuePosition, sessionId: session._id, adminAvailable: true, displayName: displayNameFor(session), code: codeFromVisitorId(visitorId) });

    if (isActive) {
      io.to('admin-room').emit('chat:new', formatSession(session));
    }
    broadcastState(io);
  }));

  socket.on('visitor:message', safeHandler(socket, 'visitor:message', async (data) => {
    const content = data?.content?.trim();
    if (!content) return;

    const session = await ChatSession.findOne({ visitorId, status: { $in: ['waiting', 'active'] } });
    if (!session) return;

    if (session.status === 'waiting') {
      socket.emit('chat:error', { message: 'Please wait. An agent will be with you shortly.' });
      return;
    }

    const msg = { role: 'visitor', name: displayNameFor(session), content, timestamp: new Date() };
    session.messages.push(msg);
    await session.save();

    io.to('admin-room').emit('chat:message', { sessionId: session._id, message: msg });
    broadcastState(io);
  }));

  socket.on('visitor:typing', () => {
    if (!socket.data.sessionId) return;
    io.to('admin-room').emit('chat:typing', { sessionId: socket.data.sessionId, visitorId });
  });

  socket.on('disconnect', safeHandler(socket, 'visitor:disconnect', async () => {
    const session = await ChatSession.findOne({ visitorId, status: 'active' });
    if (session) {
      session.messages.push({ role: 'system', content: 'Visitor disconnected', timestamp: new Date() });
      session.status = 'closed';
      session.endedAt = new Date();
      session.socketId = '';
      await session.save();
      io.to('admin-room').emit('chat:closed', { sessionId: session._id });
      promoteNext(io);
    }
    broadcastState(io);
  }));
}

function setupAdminHandlers(io, socket) {
  socket.on('admin:message', safeHandler(socket, 'admin:message', async (data) => {
    const { sessionId, content } = data || {};
    if (!content?.trim() || !sessionId) return;

    const session = await ChatSession.findById(sessionId);
    if (!session || session.status !== 'active') return;

    const msg = { role: 'admin', content: content.trim(), timestamp: new Date() };
    session.messages.push(msg);
    await session.save();

    const visitorSocket = findVisitorSocket(io, session.visitorId);
    if (visitorSocket) visitorSocket.emit('chat:message', msg);

    io.to('admin-room').emit('chat:message', { sessionId: session._id, message: msg });
  }));

  socket.on('admin:end-chat', safeHandler(socket, 'admin:end-chat', async (data) => {
    const { sessionId } = data || {};
    if (!sessionId) return;

    const session = await ChatSession.findById(sessionId);
    if (!session) return;

    session.status = 'closed';
    session.endedAt = new Date();
    session.messages.push({ role: 'system', content: 'Chat ended by admin', timestamp: new Date() });
    await session.save();

    const visitorSocket = findVisitorSocket(io, session.visitorId);
    if (visitorSocket) visitorSocket.emit('chat:closed', { reason: 'ended_by_admin' });

    io.to('admin-room').emit('chat:closed', { sessionId: session._id });
    promoteNext(io);
    broadcastState(io);
  }));

  socket.on('disconnect', () => {
    broadcastState(io);
  });
}

async function promoteNext(io) {
  const next = await ChatSession.findOne({ status: 'waiting' }).sort({ createdAt: 1 });
  if (!next) return;

  next.status = 'active';
  next.queuePosition = 0;
  next.startedAt = new Date();
  await next.save();

  const visitorSocket = findVisitorSocket(io, next.visitorId);
  if (visitorSocket) {
    visitorSocket.data.sessionId = next._id.toString();
    visitorSocket.emit('chat:status', { status: 'active', queuePosition: 0, sessionId: next._id, displayName: displayNameFor(next), code: codeFromVisitorId(next.visitorId) });
    visitorSocket.emit('chat:message', { role: 'system', content: 'An agent is now connected with you.' });
  }

  io.to('admin-room').emit('chat:new', formatSession(next));
  broadcastState(io);
}

async function broadcastState(io) {
  const active = await ChatSession.find({ status: 'active' }).sort({ createdAt: 1 }).lean();
  const waiting = await ChatSession.find({ status: 'waiting' }).sort({ createdAt: 1 }).lean();

  io.to('admin-room').emit('chat:state', {
    active: active.map(formatSession),
    waiting: waiting.map((s, i) => ({ ...formatSession(s), queuePosition: i + 1 })),
    maxActive: MAX_ACTIVE,
  });
}

function findVisitorSocket(io, visitorId) {
  return [...io.sockets.sockets.values()].find(
    (s) => s.data.role === 'visitor' && s.data.visitorId === visitorId
  );
}

function formatSession(session) {
  return {
    _id: session._id,
    visitorId: session.visitorId,
    visitorName: session.visitorName,
    displayName: displayNameFor(session),
    code: codeFromVisitorId(session.visitorId),
    pagePath: session.metadata?.pagePath || '',
    status: session.status,
    queuePosition: session.queuePosition,
    messageCount: session.messages?.length || 0,
    lastMessage: session.messages?.length ? session.messages[session.messages.length - 1] : null,
    createdAt: session.createdAt,
    startedAt: session.startedAt,
  };
}

module.exports = { setupSocket };
