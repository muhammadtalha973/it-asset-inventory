/**
 * MaintenanceLog model - the "maintenancelogs" collection (repair history).
 *
 * We keep repairs in their own collection (not inside each asset) because
 * reports need to look at ALL repairs at once (total cost, recent repairs).
 */
const mongoose = require('mongoose');

const maintenanceSchema = new mongoose.Schema({
  // Which asset was repaired (reference to the assets collection)
  asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: [true, 'asset_id is required.'] },
  issue: { type: String, required: [true, 'issue is required.'], trim: true, maxlength: 300 },
  repair_date: { type: Date, default: null }, // null = repair still open
  cost: { type: Number, min: [0, 'cost cannot be negative.'], default: null },
  technician: { type: String, trim: true, maxlength: 100, default: null },
});

maintenanceSchema.index({ asset_id: 1 });

/**
 * "Post-save" middleware: runs automatically after a repair is saved.
 * If the repair has no date it is still open, so we mark the asset
 * 'Under Repair' (retired assets are left alone).
 * (This plays the role a database trigger would play in SQL.)
 */
maintenanceSchema.post('save', async function markAssetUnderRepair(doc) {
  if (doc.repair_date) return;
  // mongoose.model('Asset') instead of require() avoids a circular import
  await mongoose.model('Asset').updateOne(
    { _id: doc.asset_id, status: { $ne: 'Retired' } },
    { $set: { status: 'Under Repair' } }
  );
});

module.exports = mongoose.model('MaintenanceLog', maintenanceSchema);
