/**
 * Tests for the /api/assets routes, against a real (temporary) MongoDB
 * filled with the sample data: 30 assets, 4 of them 'Under Repair'.
 *
 *   npm test
 */
const request = require('supertest');
const { useTestDatabase, auth, assetId, employeeId } = require('./helpers');
const app = require('../app');
const Asset = require('../models/Asset');
const MaintenanceLog = require('../models/MaintenanceLog');

useTestDatabase();

const MISSING_ID = '0123456789abcdef01234567'; // valid format, but no such document

describe('Authentication', () => {
  test('rejects requests without a token (401)', async () => {
    const res = await request(app).get('/api/assets');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/log in/i);
  });

  test('rejects an invalid token (401)', async () => {
    const res = await request(app).get('/api/assets').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  test('login returns a token only for the right credentials', async () => {
    const ok = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'secret123' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeDefined();

    const bad = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'wrong' });
    expect(bad.status).toBe(401);
  });
});

describe('GET /api/assets', () => {
  test('returns a page of assets with pagination info', async () => {
    const res = await request(app).get('/api/assets?page=2&pageSize=10').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(10);
    expect(res.body.pagination).toEqual({ page: 2, pageSize: 10, total: 30, totalPages: 3 });
  });

  test('filters by status (open repairs made 4 assets Under Repair)', async () => {
    const res = await request(app).get('/api/assets?status=Under%20Repair').set(auth);
    expect(res.body.pagination.total).toBe(4);
    expect(res.body.data.map((a) => a.asset_tag).sort()).toEqual(['IT-DSK-003', 'IT-LAP-004', 'IT-PRN-002', 'IT-UPS-002']);
  });

  test('search matches the assigned employee name (via $lookup)', async () => {
    const res = await request(app).get('/api/assets?search=farhan').set(auth);
    expect(res.body.data.map((a) => a.asset_tag).sort()).toEqual(['IT-LAP-004', 'IT-UPS-004']);
    expect(res.body.data[0].employee_name).toBe('Farhan Ali');
  });

  test('filters by department, including "Unassigned"', async () => {
    const it = await request(app).get('/api/assets?department=IT').set(auth);
    expect(it.body.data.every((a) => a.department === 'IT')).toBe(true);

    const unassigned = await request(app).get('/api/assets?department=Unassigned').set(auth);
    expect(unassigned.body.pagination.total).toBe(16);
  });

  test('treats search text literally (regex characters are escaped)', async () => {
    const res = await request(app).get(`/api/assets?search=${encodeURIComponent('.*(')}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.pagination.total).toBe(0);
  });

  test('all=true returns every matching row for Excel export', async () => {
    const res = await request(app).get('/api/assets?all=true&category=Laptop').set(auth);
    expect(res.body.data).toHaveLength(10);
  });

  test('rejects an unknown status filter (400)', async () => {
    const res = await request(app).get('/api/assets?status=Broken').set(auth);
    expect(res.status).toBe(400);
  });
});

describe('GET /api/assets/:id', () => {
  test('returns the asset with its repair history, open repairs first', async () => {
    const res = await request(app).get(`/api/assets/${await assetId('IT-LAP-004')}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.employee_name).toBe('Farhan Ali');
    expect(res.body.data.repairs).toHaveLength(2);
    expect(res.body.data.repairs[0].repair_date).toBeNull();
    expect(res.body.data.purchase_date).toBe('2021-09-05');
  });

  test('returns 404 when the asset does not exist', async () => {
    const res = await request(app).get(`/api/assets/${MISSING_ID}`).set(auth);
    expect(res.status).toBe(404);
  });

  test('returns 400 for an invalid id', async () => {
    const res = await request(app).get('/api/assets/abc').set(auth);
    expect(res.status).toBe(400);
  });
});

describe('POST /api/assets', () => {
  test('creates an asset and cleans the input (201)', async () => {
    const res = await request(app)
      .post('/api/assets')
      .set(auth)
      .send({ asset_tag: 'it-lap-031', category: 'laptop', purchase_price: '120,000', purchase_date: '2026-01-15' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      asset_tag: 'IT-LAP-031',
      category: 'Laptop',
      purchase_price: 120000,
      purchase_date: '2026-01-15',
      status: 'Working',
      assigned_to: null,
    });
  });

  test('returns 400 with details for invalid input', async () => {
    const res = await request(app)
      .post('/api/assets')
      .set(auth)
      .send({ category: 'Toaster', purchase_price: -5, purchase_date: '2024-02-30' });

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual(
      expect.arrayContaining([
        'asset_tag is required.',
        expect.stringMatching(/category must be one of/),
        'purchase_price cannot be negative.',
        expect.stringMatching(/purchase_date must be a valid date/),
      ])
    );
  });

  test('blocks NoSQL injection: an object instead of text is rejected', async () => {
    const res = await request(app).post('/api/assets').set(auth).send({ asset_tag: { $gt: '' }, category: 'Laptop' });
    expect(res.status).toBe(400);
  });

  test('blocks NoSQL injection in the query string: a repeated parameter (array) is rejected', async () => {
    const res = await request(app).get('/api/assets?status=Working&status=Retired').set(auth);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Unknown status filter.');
  });

  test('returns 409 when the asset tag already exists (unique index)', async () => {
    const res = await request(app).post('/api/assets').set(auth).send({ asset_tag: 'IT-LAP-001', category: 'Laptop' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('An asset with this asset tag already exists.');
  });
});

describe('PUT /api/assets/:id', () => {
  test('setting status to Retired also unassigns the asset', async () => {
    const id = await assetId('IT-LAP-001');
    const res = await request(app).put(`/api/assets/${id}`).set(auth).send({ asset_tag: 'IT-LAP-001', category: 'Laptop', status: 'Retired' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('Retired');
    expect(res.body.data.assigned_to).toBeNull();
  });
});

describe('Assign / unassign', () => {
  test('assigns a Working asset to an employee', async () => {
    const res = await request(app)
      .put(`/api/assets/${await assetId('IT-LAP-008')}/assign`)
      .set(auth)
      .send({ emp_id: await employeeId('kashif.abbasi@company.local') });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Asset assigned to Kashif Abbasi.');
    expect(res.body.data.department).toBe('HR');
  });

  test('refuses to assign an asset that is not Working (409)', async () => {
    const res = await request(app)
      .put(`/api/assets/${await assetId('IT-UPS-002')}/assign`)
      .set(auth)
      .send({ emp_id: await employeeId('kashif.abbasi@company.local') });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Asset status is "Under Repair". Only Working assets can be assigned.');
  });

  test('returns 404 for an unknown employee and 400 without emp_id', async () => {
    const id = await assetId('IT-LAP-008');
    expect((await request(app).put(`/api/assets/${id}/assign`).set(auth).send({ emp_id: MISSING_ID })).status).toBe(404);
    expect((await request(app).put(`/api/assets/${id}/assign`).set(auth).send({})).status).toBe(400);
  });

  test('unassigns an asset', async () => {
    const res = await request(app).put(`/api/assets/${await assetId('IT-LAP-001')}/unassign`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.employee_name).toBeNull();
  });
});

describe('DELETE /api/assets/:id', () => {
  test('deletes the asset and its repair history', async () => {
    const id = await assetId('IT-LAP-004');
    const res = await request(app).delete(`/api/assets/${id}`).set(auth);
    expect(res.status).toBe(200);
    expect(await Asset.countDocuments({ _id: id })).toBe(0);
    expect(await MaintenanceLog.countDocuments({ asset_id: id })).toBe(0);
  });

  test('returns 404 when nothing was deleted', async () => {
    const res = await request(app).delete(`/api/assets/${MISSING_ID}`).set(auth);
    expect(res.status).toBe(404);
  });
});

describe('POST /api/maintenance', () => {
  test('an open repair (no date) marks the asset Under Repair', async () => {
    const id = await assetId('IT-LAP-008');
    const res = await request(app).post('/api/maintenance').set(auth).send({ asset_id: id, issue: 'Fan noise', cost: 2500 });
    expect(res.status).toBe(201);
    expect(res.body.data.asset_status).toBe('Under Repair');
  });

  test('a completed repair (with date) does not change the status', async () => {
    const id = await assetId('IT-LAP-008');
    const res = await request(app).post('/api/maintenance').set(auth).send({ asset_id: id, issue: 'Cleaned', repair_date: '2026-01-02' });
    expect(res.body.data.asset_status).toBe('Working');
  });
});

describe('POST /api/assets/import', () => {
  test('inserts valid rows and reports failed rows with reasons', async () => {
    const rows = [
      { _row: 2, asset_tag: 'IT-LAP-050', category: 'Laptop', assigned_to_email: 'Farhan.Ali@company.local' },
      { _row: 3, asset_tag: 'IT-LAP-001', category: 'Laptop' }, // already in the database
      { _row: 4, asset_tag: 'IT-LAP-052', category: 'Spaceship' }, // invalid category
      { _row: 5, asset_tag: 'IT-LAP-053', category: 'Laptop', assigned_to_email: 'nobody@company.local' },
      { _row: 6, asset_tag: 'IT-LAP-054', category: 'Printer', purchase_date: '2026-02-03' },
    ];
    const res = await request(app).post('/api/assets/import').set(auth).send({ rows });

    expect(res.status).toBe(200);
    expect(res.body.inserted).toBe(2);
    expect(res.body.failed.map((f) => f.row)).toEqual([3, 4, 5]);
    expect(res.body.failed[0].errors[0]).toBe('An asset with this asset tag already exists.');

    // The email was matched case-insensitively
    const imported = await Asset.findOne({ asset_tag: 'IT-LAP-050' }).populate('assigned_to').lean();
    expect(imported.assigned_to.name).toBe('Farhan Ali');
  });

  test('rejects a missing rows array (400)', async () => {
    const res = await request(app).post('/api/assets/import').set(auth).send({});
    expect(res.status).toBe(400);
  });
});
