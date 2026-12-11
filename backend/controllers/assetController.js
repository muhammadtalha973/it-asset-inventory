/**
 * assetController.js - CRUD, assign/unassign and Excel import for assets.
 *
 * Lists use an AGGREGATION PIPELINE: a list of steps ("stages") MongoDB
 * runs one after another, like an assembly line:
 *   $match  -> keep only matching documents (like WHERE)
 *   $lookup -> bring in the employee document (like a JOIN)
 *   $sort / $skip / $limit -> order and paginate
 */
const mongoose = require('mongoose');
const Asset = require('../models/Asset');
const Employee = require('../models/Employee');
const MaintenanceLog = require('../models/MaintenanceLog');
const HttpError = require('../utils/httpError');
const { translateMongoError } = require('../utils/mongoErrors');
const { serializeAsset, serializeRepair } = require('../utils/serialize');
const {
  CATEGORIES,
  STATUSES,
  clean,
  validateAsset,
  parseId,
  toDate,
  escapeRegex,
  assertValid,
} = require('../utils/validate');

const { ObjectId } = mongoose.Types;

/** Stages that attach the assigned employee to each asset as `employee`. */
const JOIN_EMPLOYEE = [
  { $lookup: { from: 'employees', localField: 'assigned_to', foreignField: '_id', as: 'employee' } },
  // $lookup returns an array; turn it into a single object (or remove it if empty)
  { $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
];

/**
 * Build the pipeline stages for the list filters.
 * Every value is checked/cleaned first, and search text is escaped,
 * so user input can never become a query operator or a regex pattern.
 */
function buildAssetFilterStages(q = {}) {
  const assetMatch = {}; // filters on the asset itself (run BEFORE the join: faster, uses indexes)
  const joinedMatch = {}; // filters that need the employee (run AFTER the join)

  const category = clean(q.category);
  if (category) {
    if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Unknown category filter.');
    assetMatch.category = category;
  }

  const status = clean(q.status);
  if (status) {
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status filter.');
    assetMatch.status = status;
  }

  const department = clean(q.department);
  if (department === 'Unassigned') assetMatch.assigned_to = null;
  else if (department) joinedMatch['employee.department'] = department;

  const search = clean(q.search);
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i'); // 'i' = ignore upper/lower case
    joinedMatch.$or = [
      { asset_tag: pattern },
      { brand_model: pattern },
      { serial_no: pattern },
      { 'employee.name': pattern },
    ];
  }

  const stages = [{ $match: assetMatch }, ...JOIN_EMPLOYEE];
  if (Object.keys(joinedMatch).length) stages.push({ $match: joinedMatch });
  return stages;
}

/** Fetch one asset (with its employee) or throw 404. */
async function findAssetOr404(id) {
  const [asset] = await Asset.aggregate([{ $match: { _id: new ObjectId(id) } }, ...JOIN_EMPLOYEE]);
  if (!asset) throw new HttpError(404, 'Asset not found.');
  return serializeAsset(asset);
}

/** Validated form data -> fields to store (text dates become real Dates). */
function toAssetFields(data) {
  return {
    ...data,
    purchase_date: toDate(data.purchase_date),
    warranty_end: toDate(data.warranty_end),
  };
}

// GET /api/assets?search=&category=&status=&department=&page=1&pageSize=10
// Add &all=true to get every matching row (used by "Export to Excel").
async function listAssets(req, res) {
  const filterStages = buildAssetFilterStages(req.query);

  if (req.query.all === 'true') {
    const rows = await Asset.aggregate([...filterStages, { $sort: { asset_tag: 1 } }, { $limit: 10000 }]);
    const data = rows.map(serializeAsset);
    return res.json({ data, pagination: { page: 1, pageSize: data.length, total: data.length, totalPages: 1 } });
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 10));

  // $facet runs two sub-pipelines on the same filtered documents:
  // one counts them, the other returns just the requested page.
  const [result] = await Asset.aggregate([
    ...filterStages,
    {
      $facet: {
        total: [{ $count: 'count' }],
        rows: [{ $sort: { created_at: -1, _id: -1 } }, { $skip: (page - 1) * pageSize }, { $limit: pageSize }],
      },
    },
  ]);

  const total = result.total[0]?.count ?? 0;
  res.json({
    data: result.rows.map(serializeAsset),
    pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  });
}

// GET /api/assets/:id   (asset + its repair history)
async function getAsset(req, res) {
  const id = parseId(req.params.id);
  const asset = await findAssetOr404(id);

  const repairs = await MaintenanceLog.aggregate([
    { $match: { asset_id: new ObjectId(id) } },
    // Open repairs (no date) first, then newest first
    { $addFields: { is_open: { $cond: [{ $eq: [{ $ifNull: ['$repair_date', null] }, null] }, 1, 0] } } },
    { $sort: { is_open: -1, repair_date: -1, _id: -1 } },
  ]);

  res.json({ data: { ...asset, repairs: repairs.map(serializeRepair) } });
}

// POST /api/assets
async function createAsset(req, res) {
  const { errors, data } = validateAsset(req.body);
  assertValid(errors);

  // New assets start unassigned; use /assign to give one to an employee
  const created = await Asset.create({ ...toAssetFields(data), assigned_to: null });
  const asset = await findAssetOr404(String(created._id));
  res.status(201).json({ message: 'Asset created.', data: asset });
}

// PUT /api/assets/:id
async function updateAsset(req, res) {
  const id = parseId(req.params.id);
  const { errors, data } = validateAsset(req.body);
  assertValid(errors);

  const update = toAssetFields(data);
  // Assignment changes only through /assign and /unassign,
  // except that a Retired asset is automatically taken back from its user.
  if (data.status === 'Retired') update.assigned_to = null;

  const result = await Asset.updateOne({ _id: id }, { $set: update }, { runValidators: true });
  if (result.matchedCount === 0) throw new HttpError(404, 'Asset not found.');

  const asset = await findAssetOr404(id);
  res.json({ message: 'Asset updated.', data: asset });
}

// DELETE /api/assets/:id   (also deletes its repair history)
async function deleteAsset(req, res) {
  const id = parseId(req.params.id);
  const result = await Asset.deleteOne({ _id: id });
  if (result.deletedCount === 0) throw new HttpError(404, 'Asset not found.');

  // MongoDB has no "ON DELETE CASCADE", so we remove the child records ourselves
  await MaintenanceLog.deleteMany({ asset_id: id });
  res.json({ message: 'Asset deleted.' });
}

// PUT /api/assets/:id/assign   body: { emp_id }
// Rule: only 'Working' assets can be assigned.
async function assignAsset(req, res) {
  const assetId = parseId(req.params.id);
  const empId = parseId(req.body?.emp_id, 'emp_id');

  const employee = await Employee.findById(empId).lean();
  if (!employee) throw new HttpError(404, 'Employee not found.');

  // ATOMIC check-and-update: the status condition is part of the filter,
  // so the asset is only changed if it is still 'Working' at that exact moment
  // (two people cannot assign a broken laptop at the same time).
  const updated = await Asset.findOneAndUpdate(
    { _id: assetId, status: 'Working' },
    { $set: { assigned_to: empId } }
  );

  if (!updated) {
    const asset = await Asset.findById(assetId).lean();
    if (!asset) throw new HttpError(404, 'Asset not found.');
    throw new HttpError(409, `Asset status is "${asset.status}". Only Working assets can be assigned.`);
  }

  const asset = await findAssetOr404(assetId);
  res.json({ message: `Asset assigned to ${employee.name}.`, data: asset });
}

// PUT /api/assets/:id/unassign
async function unassignAsset(req, res) {
  const id = parseId(req.params.id);
  const result = await Asset.updateOne({ _id: id }, { $set: { assigned_to: null } });
  if (result.matchedCount === 0) throw new HttpError(404, 'Asset not found.');
  const asset = await findAssetOr404(id);
  res.json({ message: 'Asset unassigned.', data: asset });
}

// POST /api/assets/import   body: { rows: [ {asset_tag, category, ...}, ... ] }
// Inserts every valid row and reports the rows that failed, with reasons.
async function importAssets(req, res) {
  const rows = req.body?.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(400, 'Send a non-empty "rows" array.');
  }
  if (rows.length > 1000) {
    throw new HttpError(400, 'You can import at most 1000 rows at a time.');
  }

  // Load all employee emails once, so we can turn "assigned_to_email" into an id
  const employees = await Employee.find({ email: { $ne: null } }, { email: 1 }).lean();
  const empIdByEmail = new Map(employees.map((e) => [e.email, e._id]));

  const failed = [];
  const seenTags = new Set();
  let inserted = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || {};
    const rowNumber = Number(row._row) || i + 2; // +2: Excel row 1 is the header
    const { errors, data } = validateAsset(row);

    // Optional assignment by email
    let assignedTo = null;
    const email = clean(row.assigned_to_email)?.toLowerCase();
    if (email) {
      assignedTo = empIdByEmail.get(email) ?? null;
      if (!assignedTo) errors.push(`No employee with email ${email}.`);
      else if (data.status !== 'Working') errors.push('Only Working assets can be assigned.');
    }

    // Duplicate tag inside the same file
    if (data.asset_tag) {
      if (seenTags.has(data.asset_tag)) errors.push('Duplicate asset_tag in this file.');
      seenTags.add(data.asset_tag);
    }

    if (errors.length > 0) {
      failed.push({ row: rowNumber, asset_tag: data.asset_tag, errors });
      continue;
    }

    try {
      await Asset.create({ ...toAssetFields(data), assigned_to: assignedTo });
      inserted++;
    } catch (err) {
      // e.g. the tag already exists in the database (duplicate key)
      const known = translateMongoError(err);
      if (!known) throw err; // unexpected problem: stop and report a server error
      failed.push({ row: rowNumber, asset_tag: data.asset_tag, errors: known.details || [known.message] });
    }
  }

  res.json({
    message: `${inserted} asset(s) imported, ${failed.length} row(s) failed.`,
    inserted,
    failed,
  });
}

module.exports = {
  buildAssetFilterStages,
  listAssets,
  getAsset,
  createAsset,
  updateAsset,
  deleteAsset,
  assignAsset,
  unassignAsset,
  importAssets,
};
