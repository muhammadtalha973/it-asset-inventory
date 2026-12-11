/**
 * Translate MongoDB / Mongoose errors into friendly HTTP responses.
 */

// Messages for duplicate values, by field name (unique indexes in /models)
const DUPLICATE_MESSAGES = {
  asset_tag: 'An asset with this asset tag already exists.',
  serial_no: 'An asset with this serial number already exists.',
  email: 'An employee with this email already exists.',
};

/**
 * @returns {{status:number, message:string, details?:string[]} | null}
 *          null if it is not a database error we recognise
 */
function translateMongoError(err) {
  if (!err) return null;

  // E11000 duplicate key: a unique index was violated
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    return { status: 409, message: DUPLICATE_MESSAGES[field] || 'This value already exists.' };
  }

  // Mongoose schema validation (required, enum, min, maxlength...)
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return { status: 400, message: 'Validation failed', details };
  }

  // A value could not be converted to the schema type (e.g. "abc" as a Date)
  if (err.name === 'CastError') {
    return { status: 400, message: `Invalid value for ${err.path}.` };
  }

  // The database server is down or unreachable
  if (err.name === 'MongooseServerSelectionError' || err.name === 'MongoNetworkError') {
    return { status: 503, message: 'The database is not reachable. Please try again later.' };
  }

  return null;
}

module.exports = { translateMongoError };
