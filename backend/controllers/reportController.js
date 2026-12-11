/**
 * reportController.js - read-only reports built with MongoDB AGGREGATION
 * PIPELINES. These are the heart of the "database" part of the project,
 * so each stage is commented.
 *
 * Useful operators:
 *   $group  -> group documents and calculate totals (like GROUP BY)
 *   $sum    -> add up values ($sum: 1 counts documents)
 *   $ifNull -> use a default when a field is null/missing
 *   $lookup -> bring in documents from another collection (like a JOIN)
 */
const Asset = require('../models/Asset');
const MaintenanceLog = require('../models/MaintenanceLog');
const HttpError = require('../utils/httpError');
const { dateOnly, serializeAsset } = require('../utils/serialize');

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Today at 00:00, stored the same way as our dates (midnight UTC).
 * Uses the server's local calendar date (set TZ=Asia/Karachi in production).
 */
function today() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/** Filter: warranty ends between today and today + N days, not retired */
function warrantyFilter(days) {
  const start = today();
  return {
    status: { $ne: 'Retired' },
    warranty_end: { $gte: start, $lte: new Date(start.getTime() + days * DAY_MS) },
  };
}

// GET /api/reports/summary  -> numbers for the dashboard
async function summary(req, res) {
  // Independent queries run in parallel
  const [totals, byStatus, byCategory, repairTotals, warrantyCount, recentRepairs] = await Promise.all([
    // _id: null puts ALL documents into one group
    Asset.aggregate([
      { $group: { _id: null, total_assets: { $sum: 1 }, total_value: { $sum: { $ifNull: ['$purchase_price', 0] } } } },
    ]),

    Asset.aggregate([{ $group: { _id: '$status', asset_count: { $sum: 1 } } }]),

    Asset.aggregate([
      { $group: { _id: '$category', asset_count: { $sum: 1 } } },
      { $sort: { asset_count: -1 } },
    ]),

    MaintenanceLog.aggregate([
      {
        $group: {
          _id: null,
          total_repair_cost: { $sum: { $ifNull: ['$cost', 0] } },
          total_repairs: { $sum: 1 },
          // $cond = if/else: count 1 for repairs without a date (still open)
          open_repairs: { $sum: { $cond: [{ $eq: [{ $ifNull: ['$repair_date', null] }, null] }, 1, 0] } },
        },
      },
    ]),

    Asset.countDocuments(warrantyFilter(30)),

    MaintenanceLog.aggregate([
      { $addFields: { is_open: { $cond: [{ $eq: [{ $ifNull: ['$repair_date', null] }, null] }, 1, 0] } } },
      { $sort: { is_open: -1, repair_date: -1, _id: -1 } }, // open repairs first, then newest
      { $limit: 6 },
      { $lookup: { from: 'assets', localField: 'asset_id', foreignField: '_id', as: 'asset' } },
      { $unwind: '$asset' },
    ]),
  ]);

  // Make sure every status appears, even with 0 assets
  const statusCounts = { Working: 0, 'Under Repair': 0, Retired: 0 };
  byStatus.forEach((r) => { statusCounts[r._id] = r.asset_count; });

  res.json({
    data: {
      total_assets: totals[0]?.total_assets ?? 0,
      total_value: totals[0]?.total_value ?? 0,
      total_repair_cost: repairTotals[0]?.total_repair_cost ?? 0,
      total_repairs: repairTotals[0]?.total_repairs ?? 0,
      open_repairs: repairTotals[0]?.open_repairs ?? 0,
      warranty_expiring_30: warrantyCount,
      by_status: Object.entries(statusCounts).map(([status, asset_count]) => ({ status, asset_count })),
      by_category: byCategory.map((c) => ({ category: c._id, asset_count: c.asset_count })),
      recent_repairs: recentRepairs.map((r) => ({
        log_id: String(r._id),
        asset_id: String(r.asset_id),
        asset_tag: r.asset.asset_tag,
        brand_model: r.asset.brand_model,
        issue: r.issue,
        repair_date: dateOnly(r.repair_date),
        cost: r.cost,
        technician: r.technician,
      })),
    },
  });
}

// GET /api/reports/warranty-expiring?days=30
async function warrantyExpiring(req, res) {
  const days = req.query.days === undefined ? 30 : Number(req.query.days);
  if (!Number.isInteger(days) || days < 1 || days > 3650) {
    throw new HttpError(400, 'days must be a whole number between 1 and 3650.');
  }

  const rows = await Asset.aggregate([
    { $match: warrantyFilter(days) },
    { $lookup: { from: 'employees', localField: 'assigned_to', foreignField: '_id', as: 'employee' } },
    { $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
    // $dateDiff: whole days between today and the warranty end
    { $addFields: { days_left: { $dateDiff: { startDate: today(), endDate: '$warranty_end', unit: 'day' } } } },
    { $sort: { warranty_end: 1 } },
  ]);

  res.json({ days, data: rows.map((r) => ({ ...serializeAsset(r), days_left: r.days_left })) });
}

// GET /api/reports/repair-costs  -> total repair cost per asset, highest first
async function repairCosts(req, res) {
  const rows = await MaintenanceLog.aggregate([
    // One group per asset
    {
      $group: {
        _id: '$asset_id',
        repair_count: { $sum: 1 },
        total_repair_cost: { $sum: { $ifNull: ['$cost', 0] } },
        last_repair_date: { $max: '$repair_date' }, // $max ignores nulls (open repairs)
      },
    },
    { $lookup: { from: 'assets', localField: '_id', foreignField: '_id', as: 'asset' } },
    { $unwind: '$asset' },
    { $sort: { total_repair_cost: -1, repair_count: -1 } },
  ]);

  res.json({
    data: rows.map((r) => ({
      asset_id: String(r._id),
      asset_tag: r.asset.asset_tag,
      category: r.asset.category,
      brand_model: r.asset.brand_model,
      status: r.asset.status,
      repair_count: r.repair_count,
      total_repair_cost: r.total_repair_cost,
      purchase_price: r.asset.purchase_price,
      last_repair_date: dateOnly(r.last_repair_date),
    })),
  });
}

// GET /api/reports/unassigned  -> Working assets that nobody is using
async function unassigned(req, res) {
  const rows = await Asset.find({ status: 'Working', assigned_to: null })
    .sort({ category: 1, asset_tag: 1 })
    .lean();
  res.json({ data: rows.map(serializeAsset) });
}

// GET /api/reports/by-department  -> asset count and value per department
// Assets with no employee are grouped as 'Unassigned'. Retired assets are excluded.
async function byDepartment(req, res) {
  const rows = await Asset.aggregate([
    { $match: { status: { $ne: 'Retired' } } },
    { $lookup: { from: 'employees', localField: 'assigned_to', foreignField: '_id', as: 'employee' } },
    { $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: {
          $cond: [
            { $eq: [{ $ifNull: ['$assigned_to', null] }, null] },
            'Unassigned',
            { $ifNull: ['$employee.department', 'No department'] },
          ],
        },
        asset_count: { $sum: 1 },
        total_value: { $sum: { $ifNull: ['$purchase_price', 0] } },
        employees: { $addToSet: '$assigned_to' }, // unique list of employee ids
      },
    },
    {
      $project: {
        _id: 0,
        department: '$_id',
        asset_count: 1,
        total_value: 1,
        // count the employee ids, ignoring null (unassigned)
        employees_with_assets: { $size: { $filter: { input: '$employees', cond: { $ne: ['$$this', null] } } } },
      },
    },
    { $sort: { total_value: -1 } },
  ]);
  res.json({ data: rows });
}

module.exports = { summary, warrantyExpiring, repairCosts, unassigned, byDepartment };
