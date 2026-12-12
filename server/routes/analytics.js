const rateLimit = require('express-rate-limit');
const Analytics = require('../models/Analytics');
const { asyncHandler } = require('../middleware/errorHandler');
const { sha256 } = require('../utils/security');

const MAX_UNIQUE_IPS = 5000;

const today = () => new Date().toISOString().slice(0, 10);

const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: 'Too many tracking requests' },
  standardHeaders: true,
  legacyHeaders: false,
});

const getClientIp = (req) => {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) {
    const ip = fwd.split(',')[0]?.trim();
    if (ip) return ip;
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

exports.track = [
  trackLimiter,
  asyncHandler(async (req, res) => {
    const rawIp = getClientIp(req);
    const ipHash = sha256(rawIp + (process.env.ANALYTICS_SALT || 'portfolio-default-salt'));
    const date = today();

    // Atomic upsert: the previous read-modify-write lost increments (and
    // unique-IP adds) when requests raced. $inc always applies; the hashed
    // IP is then added under the daily cap via a conditional update.
    const upsert = { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true };
    let record;
    try {
      record = await Analytics.findOneAndUpdate(
        { date },
        { $inc: { pageViews: 1 }, $setOnInsert: { date } },
        upsert
      );
    } catch (err) {
      // Two first-hits-of-the-day can race the insert on the unique `date`
      // index (E11000) — the row exists by now, so just retry the increment.
      if (err?.code !== 11000) throw err;
      record = await Analytics.findOneAndUpdate(
        { date },
        { $inc: { pageViews: 1 } },
        { returnDocument: 'after' }
      );
    }
    if (record) {
      await Analytics.findOneAndUpdate(
        {
          _id: record._id,
          $expr: { $lt: [{ $size: { $ifNull: ['$uniqueIPs', []] } }, MAX_UNIQUE_IPS] },
        },
        { $addToSet: { uniqueIPs: ipHash } }
      ).catch(() => {});
    }
    res.json({ ok: true });
  }),
];

exports.stats = asyncHandler(async (req, res) => {
  const records = await Analytics.find().sort({ date: -1 }).limit(90);
  const total = records.reduce((s, r) => s + r.pageViews, 0);
  const unique = [...new Set(records.flatMap((r) => r.uniqueIPs))].length;
  res.json({ records, total, unique });
});
