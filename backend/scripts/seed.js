/**
 * seed.js - fill the database with sample data.
 *   npm run db:seed
 *
 * WARNING: deletes all existing employees, assets and repairs first.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const db = require('../db');
const Employee = require('../models/Employee');
const Asset = require('../models/Asset');
const MaintenanceLog = require('../models/MaintenanceLog');
const { toDate } = require('../utils/validate');
const { EMPLOYEES, ASSETS, REPAIRS } = require('./seed-data');

async function seedDatabase() {
  // 1. Start clean
  await MaintenanceLog.deleteMany({});
  await Asset.deleteMany({});
  await Employee.deleteMany({});

  // 2. Make sure the indexes from the models exist (unique tag, serial, email...)
  await Promise.all([Employee.syncIndexes(), Asset.syncIndexes(), MaintenanceLog.syncIndexes()]);

  // 3. Employees, then remember each new _id by email
  const employees = await Employee.insertMany(EMPLOYEES);
  const empIdByEmail = new Map(employees.map((e) => [e.email, e._id]));

  // 4. Assets, linked to employees by email
  const assets = await Asset.insertMany(
    ASSETS.map(({ email, ...a }) => ({
      ...a,
      purchase_date: toDate(a.purchase_date),
      warranty_end: toDate(a.warranty_end),
      assigned_to: email ? empIdByEmail.get(email) : null,
    }))
  );
  const assetIdByTag = new Map(assets.map((a) => [a.asset_tag, a._id]));

  // 5. Repairs, one by one with create() so the post-save hook runs
  //    (insertMany would skip it) and open repairs mark assets 'Under Repair'
  for (const { asset_tag, ...r } of REPAIRS) {
    await MaintenanceLog.create({ ...r, asset_id: assetIdByTag.get(asset_tag), repair_date: toDate(r.repair_date) });
  }

  return { employees: employees.length, assets: assets.length, repairs: REPAIRS.length };
}

// Run directly: connect, seed, disconnect
if (require.main === module) {
  (async () => {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set in backend/.env');
    await db.connect();
    const counts = await seedDatabase();
    const underRepair = await Asset.countDocuments({ status: 'Under Repair' });
    console.log(`Seeded ${counts.employees} employees, ${counts.assets} assets, ${counts.repairs} repairs.`);
    console.log(`${underRepair} assets were marked 'Under Repair' by open repairs.`);
    await db.disconnect();
  })().catch(async (err) => {
    console.error('Seeding failed:', err.message);
    await db.disconnect().catch(() => {});
    process.exit(1);
  });
}

module.exports = { seedDatabase };
