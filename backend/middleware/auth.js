/**
 * auth.js - protect routes with a JSON Web Token (JWT).
 *
 * The browser sends:   Authorization: Bearer <token>
 * We verify the token's signature with JWT_SECRET. If it is valid and not
 * expired, the request continues; otherwise we answer 401 Unauthorized.
 */
const jwt = require('jsonwebtoken');
const HttpError = require('../utils/httpError');

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'Please log in first (missing token).'));
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Your session has expired. Please log in again.'
        : 'Invalid token. Please log in again.';
    return next(new HttpError(401, message));
  }
}

module.exports = requireAuth;
