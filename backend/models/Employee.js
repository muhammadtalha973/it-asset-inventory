/**
 * Employee model - the "employees" collection.
 * A Mongoose schema describes the shape of each document, like a table
 * definition does in SQL (but MongoDB itself is schema-less).
 */
const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'name is required.'], trim: true, maxlength: 100 },
    department: { type: String, trim: true, maxlength: 50, default: null },
    email: { type: String, trim: true, lowercase: true, maxlength: 150, default: null },
  },
  {
    // Adds created_at / updated_at automatically
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// UNIQUE email, but only when an email is set (many employees may have none).
// A "partial index" only includes documents that match the filter.
employeeSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } }
);
employeeSchema.index({ department: 1 });

module.exports = mongoose.model('Employee', employeeSchema);
