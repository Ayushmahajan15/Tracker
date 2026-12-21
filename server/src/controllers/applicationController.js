const { Application, STATUSES } = require('../models/Application');
const ApiError = require('../utils/ApiError');

// Only these fields may be set by the client. Anything else in the body
// (e.g. _id, createdAt) is ignored.
const EDITABLE_FIELDS = [
  'company',
  'role',
  'status',
  'location',
  'jobUrl',
  'appliedDate',
  'followUpDate',
  'notes',
];

const SORT_OPTIONS = {
  newest: { appliedDate: -1, _id: -1 },
  oldest: { appliedDate: 1, _id: 1 },
  company: { company: 1, _id: 1 },
};

const MAX_LIMIT = 100;
const CLOSED_STATUSES = ['offer', 'rejected'];

function pickEditable(body) {
  const result = {};
  for (const field of EDITABLE_FIELDS) {
    if (body[field] !== undefined) result[field] = body[field];
  }
  return result;
}

// Search text is user input: escape it so characters like "." or "(" are
// matched literally instead of being treated as regex syntax.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePositiveInt(value, name, fallback) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw ApiError.badRequest(`${name} must be a positive integer`);
  }
  return number;
}

// Dates from the client are calendar days ("2026-12-01"), which JavaScript
// parses as midnight UTC, so "today" is also measured in UTC.
function endOfToday() {
  const date = new Date();
  date.setUTCHours(23, 59, 59, 999);
  return date;
}

// Follow-up is "due" when its date has arrived and the application is still open.
function followUpDueFilter() {
  return {
    followUpDate: { $ne: null, $lte: endOfToday() },
    status: { $nin: CLOSED_STATUSES },
  };
}

// GET /api/applications?status=&search=&sort=&page=&limit=&followUpDue=true
async function listApplications(req, res) {
  // A repeated parameter (?status=a&status=b) arrives as an array: reject it.
  for (const [key, value] of Object.entries(req.query)) {
    if (typeof value !== 'string') {
      throw ApiError.badRequest(`Query parameter "${key}" must be given once`);
    }
  }

  const { status, search, sort = 'newest', followUpDue } = req.query;
  const filter = {};

  if (status && status !== 'all') {
    if (!STATUSES.includes(status)) {
      throw ApiError.badRequest(`status must be one of: all, ${STATUSES.join(', ')}`);
    }
    filter.status = status;
  }

  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ company: pattern }, { role: pattern }, { location: pattern }];
  }

  if (followUpDue === 'true') {
    // $and keeps this alongside any status filter instead of overwriting it.
    filter.$and = [followUpDueFilter()];
  }

  if (!SORT_OPTIONS[sort]) {
    throw ApiError.badRequest(`sort must be one of: ${Object.keys(SORT_OPTIONS).join(', ')}`);
  }

  const page = parsePositiveInt(req.query.page, 'page', 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 'limit', 20), MAX_LIMIT);

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(SORT_OPTIONS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Application.countDocuments(filter),
  ]);

  res.json({
    data: items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

// GET /api/applications/stats
async function getStats(req, res) {
  const [grouped, followUpsDue] = await Promise.all([
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Application.countDocuments(followUpDueFilter()),
  ]);

  // Start every status at 0 so the client always gets the full set of keys.
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const { _id, count } of grouped) byStatus[_id] = count;

  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  res.json({ data: { total, byStatus, followUpsDue } });
}

// GET /api/applications/:id
async function getApplication(req, res) {
  const application = await Application.findById(req.params.id).lean();
  if (!application) throw ApiError.notFound('Application not found');
  res.json({ data: application });
}

// POST /api/applications
async function createApplication(req, res) {
  const application = await Application.create(pickEditable(req.body));
  res.status(201).json({ data: application });
}

// PATCH /api/applications/:id
async function updateApplication(req, res) {
  const updates = pickEditable(req.body);
  if (Object.keys(updates).length === 0) {
    throw ApiError.badRequest(`Provide at least one of: ${EDITABLE_FIELDS.join(', ')}`);
  }

  const application = await Application.findById(req.params.id);
  if (!application) throw ApiError.notFound('Application not found');

  // set() + save() (rather than findByIdAndUpdate) runs every schema
  // validator against the whole merged document, including the
  // followUpDate >= appliedDate rule.
  application.set(updates);
  await application.save();
  res.json({ data: application });
}

// DELETE /api/applications/:id
async function deleteApplication(req, res) {
  const application = await Application.findByIdAndDelete(req.params.id);
  if (!application) throw ApiError.notFound('Application not found');
  res.status(204).end();
}

module.exports = {
  listApplications,
  getStats,
  getApplication,
  createApplication,
  updateApplication,
  deleteApplication,
};
