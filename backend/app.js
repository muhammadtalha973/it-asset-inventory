/**
 * app.js - builds the Express application (routes + middleware).
 *
 * It does NOT start the server or connect to MongoDB; server.js does that.
 * Keeping them separate lets our Jest tests import the app directly.
 */
const express = require('express');
const cors = require('cors');
const db = require('./db');
const requireAuth = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const assetRoutes = require('./routes/assetRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const maintenanceRoutes = require('./routes/maintenanceRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();

// CORS: which websites may call this API from the browser.
// CORS_ORIGIN can hold several URLs separated by commas.
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, '')) // ignore a trailing slash
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins }));

// Parse JSON bodies. 5 MB is enough for ~1000 imported Excel rows.
app.use(express.json({ limit: '5mb' }));

// Health check (public). Render and uptime monitors call this.
app.get('/api/health', async (req, res) => {
  try {
    if (!(await db.ping())) throw new Error('Not connected');
    res.json({ status: 'ok', database: 'up', time: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'down', error: err.message });
  }
});

// Public route
app.use('/api/auth', authRoutes);

// Everything below requires a valid JWT
app.use('/api/assets', requireAuth, assetRoutes);
app.use('/api/employees', requireAuth, employeeRoutes);
app.use('/api/maintenance', requireAuth, maintenanceRoutes);
app.use('/api/reports', requireAuth, reportRoutes);

// 404 + error handler must be registered LAST
app.use(notFound);
app.use(errorHandler);

module.exports = app;
