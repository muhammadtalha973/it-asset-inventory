/**
 * maintenanceController.js - repair history.
 */
const mongoose = require('mongoose');
const Asset = require('../models/Asset');
const MaintenanceLog = require('../models/MaintenanceLog');
const HttpError = require('../utils/httpError');
const { serializeRepair } = require('../utils/serialize');
const { validateMaintenance, parseId, toDate, assertValid } = require('../utils/validate');

async function assertAssetExists(assetId) {
  const exists = await Asset.exists({ _id: assetId });
  if (!exists) throw new HttpError(404, 'Asset not found.');
}

// GET /api/maintenance/:assetId
async function listForAsset(req, res) {
  const assetId = parseId(req.params.assetId, 'assetId');
  await assertAssetExists(assetId);

  const rows = await MaintenanceLog.aggregate([
    { $match: { asset_id: new mongoose.Types.ObjectId(assetId) } },
    // Open repairs (no date) first, then newest first
    { $addFields: { is_open: { $cond: [{ $eq: [{ $ifNull: ['$repair_date', null] }, null] }, 1, 0] } } },
    { $sort: { is_open: -1, repair_date: -1, _id: -1 } },
  ]);
  res.json({ data: rows.map(serializeRepair) });
}

// POST /api/maintenance   body: { asset_id, issue, repair_date, cost, technician }
// If repair_date is empty, the model's post-save hook marks the asset 'Under Repair'.
async function createLog(req, res) {
  const { errors, data } = validateMaintenance(req.body);
  assertValid(errors);
  await assertAssetExists(data.asset_id);

  const log = await MaintenanceLog.create({ ...data, repair_date: toDate(data.repair_date) });

  // Read the asset status back, so the UI can show what the hook did
  const asset = await Asset.findById(data.asset_id, { status: 1 }).lean();

  res.status(201).json({
    message: data.repair_date
      ? 'Repair recorded.'
      : 'Open repair recorded. Asset marked as Under Repair.',
    data: { ...serializeRepair(log.toObject()), asset_status: asset?.status },
  });
}

module.exports = { listForAsset, createLog };
