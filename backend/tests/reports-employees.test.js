/**
 * Tests for the report aggregations and employee routes.
 * Expected numbers come from scripts/seed-data.js.
 */
const request = require('supertest');
const { useTestDatabase, auth, employeeId } = require('./helpers');
const app = require('../app');
const Asset = require('../models/Asset');
const { ASSETS, REPAIRS } = require('../scripts/seed-data');

useTestDatabase();

describe('Reports', () => {
  test('summary adds up counts, value and repair cost', async () => {
    const res = await request(app).get('/api/reports/summary').set(auth);
    const s = res.body.data;

    expect(s.total_assets).toBe(30);
    expect(s.total_value).toBe(ASSETS.reduce((sum, a) => sum + a.purchase_price, 0));
    expect(s.total_repair_cost).toBe(REPAIRS.reduce((sum, r) => sum + r.cost, 0));
    expect(s.total_repairs).toBe(15);
    expect(s.open_repairs).toBe(4);
    expect(s.warranty_expiring_30).toBe(4);
    expect(s.by_status).toEqual([
      { status: 'Working', asset_count: 23 },
      { status: 'Under Repair', asset_count: 4 },
      { status: 'Retired', asset_count: 3 },
    ]);
    expect(s.by_category[0]).toEqual({ category: 'Laptop', asset_count: 10 });
    expect(s.recent_repairs[0].repair_date).toBeNull(); // open repairs first
  });

  test('warranty-expiring returns days left, soonest first', async () => {
    const res = await request(app).get('/api/reports/warranty-expiring?days=30').set(auth);
    expect(res.body.data.map((r) => r.days_left)).toEqual([9, 18, 25, 28]);

    const bad = await request(app).get('/api/reports/warranty-expiring?days=0').set(auth);
    expect(bad.status).toBe(400);
  });

  test('repair-costs is sorted by total cost, highest first', async () => {
    const res = await request(app).get('/api/reports/repair-costs').set(auth);
    expect(res.body.data[0]).toMatchObject({ asset_tag: 'IT-UPS-002', total_repair_cost: 42000 });
    const lap004 = res.body.data.find((r) => r.asset_tag === 'IT-LAP-004');
    expect(lap004).toMatchObject({ repair_count: 2, total_repair_cost: 15500, last_repair_date: '2023-06-14' });
  });

  test('unassigned lists Working assets with no employee', async () => {
    const res = await request(app).get('/api/reports/unassigned').set(auth);
    expect(res.body.data.every((a) => a.status === 'Working' && a.assigned_to === null)).toBe(true);
    expect(res.body.data).toHaveLength(11);
  });

  test('by-department groups active assets, unassigned ones together', async () => {
    const res = await request(app).get('/api/reports/by-department').set(auth);
    const byName = Object.fromEntries(res.body.data.map((d) => [d.department, d]));
    expect(byName.Unassigned.asset_count).toBe(13);
    expect(byName.Unassigned.employees_with_assets).toBe(0);
    expect(byName.IT).toMatchObject({ asset_count: 5, employees_with_assets: 3 });
  });
});

describe('Employees', () => {
  test('lists employees with their device count', async () => {
    const res = await request(app).get('/api/employees').set(auth);
    expect(res.body.data).toHaveLength(10);
    const ahmed = res.body.data.find((e) => e.name === 'Ahmed Raza');
    expect(ahmed.asset_count).toBe(3);
  });

  test('returns an employee with their devices', async () => {
    const res = await request(app).get(`/api/employees/${await employeeId('ahmed.raza@company.local')}`).set(auth);
    expect(res.body.data.assets.map((a) => a.asset_tag)).toEqual(['IT-DSK-004', 'IT-LAP-001', 'IT-UPS-001']);
  });

  test('rejects a duplicate email (409)', async () => {
    const res = await request(app).post('/api/employees').set(auth).send({ name: 'Copy', email: 'AHMED.RAZA@company.local' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('An employee with this email already exists.');
  });

  test('deleting an employee unassigns their devices', async () => {
    const id = await employeeId('ahmed.raza@company.local');
    const res = await request(app).delete(`/api/employees/${id}`).set(auth);
    expect(res.status).toBe(200);
    expect(await Asset.countDocuments({ assigned_to: id })).toBe(0);
  });
});
