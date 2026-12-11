/**
 * validate.js - input validation helpers.
 *
 * Rule of thumb: NEVER trust data from the browser (or from an Excel file).
 * Each validateX() function returns { errors: string[], data: cleanObject }.
 * If errors is empty, `data` is safe to save to MongoDB.
 *
 * NoSQL injection: an attacker could send {"status": {"$ne": null}} instead
 * of a string, turning a filter into "match everything". clean() turns every
 * value into a plain string, so query operators can never sneak in.
 */
const HttpError = require('./httpError');

const CATEGORIES = ['Laptop', 'Desktop', 'Printer', 'UPS', 'Router', 'Other'];
const STATUSES = ['Working', 'Under Repair', 'Retired'];

/** Trim strings; turn '' / undefined into null. */
function clean(value) {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  return s === '' ? null : s;
}

/** Match a value against a list without caring about case: 'laptop' -> 'Laptop'. */
function matchOption(value, options) {
  if (value === null) return null;
  return options.find((o) => o.toLowerCase() === value.toLowerCase()) || undefined;
}

/** True for a real calendar date written as YYYY-MM-DD. */
function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Parse money: returns a number, null (empty) or NaN (invalid). */
function parseMoney(value) {
  const s = clean(value);
  if (s === null) return null;
  const n = Number(s.replace(/,/g, '')); // allow "185,000"
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

function checkLength(errors, data, field, max) {
  if (data[field] && data[field].length > max) {
    errors.push(`${field} must be at most ${max} characters.`);
  }
}

function checkDate(errors, data, field) {
  if (data[field] && !isValidDate(data[field])) {
    errors.push(`${field} must be a valid date (YYYY-MM-DD).`);
  }
}

function checkMoney(errors, data, field) {
  const v = data[field];
  if (v === null) return;
  if (Number.isNaN(v)) errors.push(`${field} must be a number.`);
  else if (v < 0) errors.push(`${field} cannot be negative.`);
  else if (v > 99999999.99) errors.push(`${field} is too large.`);
}

/** Validate an asset for create / update / import. */
function validateAsset(input = {}) {
  const errors = [];
  const rawCategory = clean(input.category);
  const rawStatus = clean(input.status);

  const data = {
    asset_tag: clean(input.asset_tag)?.toUpperCase() ?? null,
    category: matchOption(rawCategory, CATEGORIES),
    brand_model: clean(input.brand_model),
    serial_no: clean(input.serial_no),
    purchase_date: clean(input.purchase_date),
    purchase_price: parseMoney(input.purchase_price),
    warranty_end: clean(input.warranty_end),
    status: rawStatus === null ? 'Working' : matchOption(rawStatus, STATUSES),
    notes: clean(input.notes),
  };

  if (!data.asset_tag) errors.push('asset_tag is required.');
  else if (!/^[A-Z0-9][A-Z0-9-]{1,29}$/.test(data.asset_tag)) {
    errors.push('asset_tag may only contain letters, numbers and dashes (e.g. IT-LAP-001).');
  }

  if (rawCategory === null) errors.push('category is required.');
  else if (!data.category) errors.push(`category must be one of: ${CATEGORIES.join(', ')}.`);

  if (!data.status) errors.push(`status must be one of: ${STATUSES.join(', ')}.`);

  checkLength(errors, data, 'brand_model', 100);
  checkLength(errors, data, 'serial_no', 50);
  checkLength(errors, data, 'notes', 500);
  checkDate(errors, data, 'purchase_date');
  checkDate(errors, data, 'warranty_end');
  checkMoney(errors, data, 'purchase_price');

  if (
    data.purchase_date && data.warranty_end &&
    isValidDate(data.purchase_date) && isValidDate(data.warranty_end) &&
    data.warranty_end < data.purchase_date // YYYY-MM-DD strings sort like dates
  ) {
    errors.push('warranty_end cannot be before purchase_date.');
  }

  return { errors, data };
}

/** Validate an employee for create / update. */
function validateEmployee(input = {}) {
  const errors = [];
  const data = {
    name: clean(input.name),
    department: clean(input.department),
    email: clean(input.email)?.toLowerCase() ?? null,
  };

  if (!data.name) errors.push('name is required.');
  checkLength(errors, data, 'name', 100);
  checkLength(errors, data, 'department', 50);
  checkLength(errors, data, 'email', 150);
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.push('email is not a valid email address.');
  }
  return { errors, data };
}

/** Validate a maintenance (repair) record. */
function validateMaintenance(input = {}) {
  const errors = [];
  const data = {
    asset_id: clean(input.asset_id),
    issue: clean(input.issue),
    repair_date: clean(input.repair_date),
    cost: parseMoney(input.cost),
    technician: clean(input.technician),
  };

  if (!data.asset_id) errors.push('asset_id is required.');
  else if (!isObjectId(data.asset_id)) errors.push('asset_id is not a valid id.');
  if (!data.issue) errors.push('issue is required.');
  checkLength(errors, data, 'issue', 300);
  checkLength(errors, data, 'technician', 100);
  checkDate(errors, data, 'repair_date');
  checkMoney(errors, data, 'cost');
  return { errors, data };
}

/** MongoDB ids (ObjectId) are 24 hexadecimal characters, e.g. 665f1c2e9b1d4a3f8c7e6d5a */
function isObjectId(value) {
  return typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
}

/** Check an id from the URL or body, or throw 400. Returns the id string. */
function parseId(value, name = 'id') {
  const id = clean(value);
  if (!isObjectId(id)) throw new HttpError(400, `${name} is not a valid id.`);
  return id;
}

/** 'YYYY-MM-DD' -> Date at midnight UTC (null stays null). */
function toDate(value) {
  return value ? new Date(`${value}T00:00:00Z`) : null;
}

/**
 * Escape special characters before using user text inside a RegExp.
 * Without this, a search like "a.*" or "((((" would be run as a pattern
 * (wrong results, or a very slow query).
 */
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Throw a 400 with all messages if validation failed. */
function assertValid(errors) {
  if (errors.length > 0) throw new HttpError(400, 'Validation failed', errors);
}

module.exports = {
  CATEGORIES,
  STATUSES,
  clean,
  isValidDate,
  validateAsset,
  validateEmployee,
  validateMaintenance,
  isObjectId,
  parseId,
  toDate,
  escapeRegex,
  assertValid,
};
