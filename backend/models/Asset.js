/**
 * Asset model - the "assets" collection (every piece of IT equipment).
 */
const mongoose = require('mongoose');
const { CATEGORIES, STATUSES } = require('../utils/validate');

const assetSchema = new mongoose.Schema(
  {
    asset_tag: {
      type: String,
      required: [true, 'asset_tag is required.'],
      uppercase: true,
      trim: true,
      maxlength: 30,
      unique: true, // creates a unique index, e.g. only one IT-LAP-001
    },
    category: {
      type: String,
      required: [true, 'category is required.'],
      enum: { values: CATEGORIES, message: `category must be one of: ${CATEGORIES.join(', ')}.` },
    },
    brand_model: { type: String, trim: true, maxlength: 100, default: null },
    serial_no: { type: String, trim: true, maxlength: 50, default: null },
    purchase_date: { type: Date, default: null },
    purchase_price: { type: Number, min: [0, 'purchase_price cannot be negative.'], default: null },
    warranty_end: { type: Date, default: null },
    status: {
      type: String,
      enum: { values: STATUSES, message: `status must be one of: ${STATUSES.join(', ')}.` },
      default: 'Working',
    },
    // Reference to an employee (like a foreign key). null = not assigned.
    assigned_to: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
    notes: { type: String, trim: true, maxlength: 500, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

// Unique serial number, but only for assets that have one
assetSchema.index(
  { serial_no: 1 },
  { unique: true, partialFilterExpression: { serial_no: { $type: 'string' } } }
);

// Indexes for the fields we filter and join on most
assetSchema.index({ status: 1 });
assetSchema.index({ category: 1 });
assetSchema.index({ assigned_to: 1 });
assetSchema.index({ warranty_end: 1 });

module.exports = mongoose.model('Asset', assetSchema);
