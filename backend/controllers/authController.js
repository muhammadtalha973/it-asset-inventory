/**
 * authController.js - single admin login.
 * Username and password come from .env (ADMIN_USERNAME / ADMIN_PASSWORD).
 */
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const HttpError = require('../utils/httpError');

/**
 * Compare two strings in "constant time" so an attacker cannot guess the
 * password by measuring how long the comparison takes. Hashing first makes
 * both buffers the same length, which timingSafeEqual requires.
 */
function safeEqual(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// POST /api/auth/login   body: { username, password }
async function login(req, res) {
  const { username, password } = req.body || {};

  if (!username || !password) {
    throw new HttpError(400, 'Username and password are required.');
  }

  const userOk = safeEqual(username, process.env.ADMIN_USERNAME);
  const passOk = safeEqual(password, process.env.ADMIN_PASSWORD);
  if (!userOk || !passOk) {
    throw new HttpError(401, 'Invalid username or password.');
  }

  const token = jwt.sign(
    { sub: process.env.ADMIN_USERNAME, role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );

  res.json({ token, user: { username: process.env.ADMIN_USERNAME, role: 'admin' } });
}

module.exports = { login };
