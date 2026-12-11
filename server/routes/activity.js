const Activity = require('../models/Activity');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

const TYPES = ['message', 'resume_download', 'page_view', 'lead', 'login_failed', 'account_locked', 'jobs_fetched'];

// ?types=message,lead — comma-separated whitelist filter. Returns null when
// the param is absent (no filtering), [] when present but nothing valid.
function parseTypes(raw) {
  if (raw === undefined) return null;
  return String(raw).split(',').map((t) => t.trim()).filter((t) => TYPES.includes(t));
}

exports.getRecent = asyncHandler(async (req, res) => {
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));
  const types = parseTypes(req.query.types);
  const filter = types && types.length ? { type: { $in: types } } : (types ? { type: { $in: [] } } : {});

  const [items, total, grouped] = await Promise.all([
    Activity.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
    Activity.countDocuments(filter),
    Activity.aggregate([{ $group: { _id: '$type', n: { $sum: 1 } } }]),
  ]);

  const byType = Object.fromEntries(TYPES.map((t) => [t, 0]));
  for (const g of grouped) if (g._id in byType) byType[g._id] = g.n;

  res.json({
    items,
    total, // matching the current filter (for "showing X of Y")
    counts: {
      total: Object.values(byType).reduce((s, n) => s + n, 0),
      byType,
      important: byType.message + byType.lead + byType.resume_download,
      failures: byType.login_failed + byType.account_locked,
      jobs: byType.jobs_fetched,
    },
  });
});

exports.remove = asyncHandler(async (req, res) => {
  const deleted = await Activity.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Activity entry not found', 404, 'NOT_FOUND');
  res.json({ ok: true, deletedCount: 1 });
});

// DELETE /api/activity            -> clear everything
// DELETE /api/activity?types=login_failed,account_locked -> clear those types only
exports.clear = asyncHandler(async (req, res) => {
  const types = parseTypes(req.query.types);
  const filter = types && types.length ? { type: { $in: types } } : (types ? { type: { $in: [] } } : {});
  const result = await Activity.deleteMany(filter);
  res.json({ ok: true, deletedCount: result.deletedCount, types: types || 'all' });
});
