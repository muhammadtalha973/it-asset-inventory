/**
 * errorHandler.js - the LAST middleware. Every thrown error ends up here
 * and is turned into a consistent JSON response:
 *
 *   { "error": "Human readable message", "details": [ ...optional ] }
 */
const { translateMongoError } = require('../utils/mongoErrors');

/** 404 for unknown /api routes */
function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Express recognises an error handler by its 4 arguments, so keep `next`.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // 1. Our own HttpError (validation, not found, ...)
  if (err.status && err.status < 500) {
    const body = { error: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json(body);
  }

  // 2. Bad JSON in the request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }

  // 3. Known database errors (duplicate value, schema validation, bad id, ...)
  const known = translateMongoError(err);
  if (known) {
    const body = { error: known.message };
    if (known.details) body.details = known.details;
    return res.status(known.status).json(body);
  }

  // 4. Anything else is a bug or an outage: log it, but do not leak details
  console.error('Unexpected error:', err);
  return res.status(500).json({ error: 'Something went wrong on the server.' });
}

module.exports = { notFound, errorHandler };
