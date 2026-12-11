/**
 * server.js - entry point: load .env, connect to MongoDB, start listening.
 *   npm run dev        (restarts automatically when you save a file)
 *   npm start          (production)
 *   npm run dev:local  (no MongoDB installed? starts a built-in one, see scripts/dev-local.js)
 */
require('dotenv').config({ quiet: true });

const app = require('./app');
const db = require('./db');

const PORT = process.env.PORT || 5000;

/** Show the connection string without the password */
function safeUri(uri) {
  return uri.replace(/\/\/([^:/]+):[^@]+@/, '//$1:****@');
}

/** @param onShutdown optional async function run before the process exits */
async function start({ onShutdown } = {}) {
  // Fail fast with a clear message if configuration is missing
  const REQUIRED_ENV = ['MONGODB_URI', 'JWT_SECRET', 'ADMIN_USERNAME', 'ADMIN_PASSWORD'];
  const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error(`Missing environment variables: ${missing.join(', ')}`);
    console.error('Copy backend/.env.example to backend/.env and fill it in.');
    process.exit(1);
  }
  if (process.env.JWT_SECRET.length < 32) {
    console.warn('WARNING: JWT_SECRET is short. Use at least 32 random characters.');
  }

  try {
    await db.connect();
    console.log(`Connected to MongoDB (${safeUri(process.env.MONGODB_URI)})`);
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    console.error('Is MongoDB running? Check MONGODB_URI in .env (or use: npm run dev:local)');
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`API running on http://localhost:${PORT}/api  (health: /api/health)`);
  });

  // Close the connection cleanly on Ctrl+C or when the host stops the app
  const shutdown = async () => {
    console.log('Shutting down...');
    server.close();
    await db.disconnect();
    if (onShutdown) await onShutdown();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

// Start only when run directly (scripts/dev-local.js calls start() itself)
if (require.main === module) start();

module.exports = { start };
