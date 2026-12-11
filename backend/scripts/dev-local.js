/**
 * dev-local.js - run the API with a built-in MongoDB. Nothing to install!
 *   npm run dev:local
 *
 * Uses the "mongodb-memory-server" package, which downloads a real MongoDB
 * server program once and starts it from Node.js.
 *  - Data is saved in backend/.local-db, so it survives restarts.
 *  - The first run fills it with the sample data.
 *  - For production use a real MongoDB (Atlas): see DEPLOYMENT.md.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { MongoMemoryServer } = require('mongodb-memory-server');

async function main() {
  const dbPath = path.join(__dirname, '..', '.local-db');
  fs.mkdirSync(dbPath, { recursive: true });

  const mongod = await MongoMemoryServer.create({
    instance: { dbPath, storageEngine: 'wiredTiger', port: 27018 },
  });
  process.env.MONGODB_URI = mongod.getUri('it_inventory');

  // Sensible defaults so it works even without a .env file
  if (!process.env.ADMIN_USERNAME) process.env.ADMIN_USERNAME = 'admin';
  if (!process.env.ADMIN_PASSWORD) process.env.ADMIN_PASSWORD = 'admin123';
  if (!process.env.JWT_SECRET) process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');

  // Seed the sample data the first time only
  const db = require('../db');
  const Employee = require('../models/Employee');
  const { seedDatabase } = require('./seed');
  await db.connect();
  if ((await Employee.estimatedDocumentCount()) === 0) {
    const counts = await seedDatabase();
    console.log(`First run: added ${counts.employees} employees, ${counts.assets} assets, ${counts.repairs} repairs.`);
  }
  await db.disconnect();

  console.log(`Local MongoDB running (data folder: ${dbPath})`);
  console.log(`Log in with: ${process.env.ADMIN_USERNAME} / ${process.env.ADMIN_PASSWORD}`);

  // When the API stops (Ctrl+C), stop MongoDB too but keep the data folder
  await require('../server').start({
    onShutdown: () => mongod.stop({ doCleanup: false }),
  });
}

main().catch((err) => {
  console.error('Could not start the local database:', err.message);
  process.exit(1);
});
