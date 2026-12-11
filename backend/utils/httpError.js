/**
 * An Error that carries an HTTP status code.
 * Throw it from any controller and the error handler sends the right response:
 *
 *   throw new HttpError(404, 'Asset not found');
 *   throw new HttpError(400, 'Validation failed', ['asset_tag is required']);
 */
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

module.exports = HttpError;
