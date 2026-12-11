/**
 * Shared test setup. Every test starts from the same sample data
 * (seedDatabase), so tests don't affect each other.
 *
 * Which MongoDB do the tests use?
 *   - TEST_MONGODB_URI set (in .env or the shell) -> that database,
 *     e.g. a separate "it_inventory_test" database on MongoDB Atlas.
 *   - not set -> mongodb-memory-server starts a temporary MongoDB
 *     (downloads the MongoDB binary once, about 800 MB on Windows).
 *
 * WARNING: the tests DELETE all data in that database before each test,
 * so the database name must end with "_test" (checked below).
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

// Fixed values for the tests (override anything loaded from .env)
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-1234567890';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'secret123';

const jwt = require('jsonwebtoken');
const db = require('../db');
const Asset = require('../models/Asset');
const Employee = require('../models/Employee');
const { seedDatabase } = require('../scripts/seed');

let mongod;

/** Database name from a connection string: ".../it_inventory_test?x=1" -> "it_inventory_test" */
function databaseName(uri) {
  const match = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/.exec(uri);
  return match ? decodeURIComponent(match[1]) : '';
}

function useTestDatabase() {
  beforeAll(async () => {
    const external = process.env.TEST_MONGODB_URI;
    if (external) {
      if (!databaseName(external).endsWith('_test')) {
        throw new Error('TEST_MONGODB_URI must point to a database whose name ends with "_test" (tests delete all its data).');
      }
      await db.connect(external);
    } else {
      // Loaded only when needed, so it isn't required when TEST_MONGODB_URI is used
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongod = await MongoMemoryServer.create();
      await db.connect(mongod.getUri('it_inventory_test'));
    }
  });

  beforeEach(async () => {
    await seedDatabase();
  });

  afterAll(async () => {
    await db.disconnect();
    if (mongod) await mongod.stop();
  });
}

const token = jwt.sign({ sub: 'admin', role: 'admin' }, process.env.JWT_SECRET);
const auth = { Authorization: `Bearer ${token}` };

/** id (string) of a seeded asset, by its tag */
async function assetId(tag) {
  const asset = await Asset.findOne({ asset_tag: tag }, { _id: 1 }).lean();
  return String(asset._id);
}

/** id (string) of a seeded employee, by email */
async function employeeId(email) {
  const employee = await Employee.findOne({ email }, { _id: 1 }).lean();
  return String(employee._id);
}

module.exports = { useTestDatabase, auth, assetId, employeeId };
