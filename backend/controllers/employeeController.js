/**
 * employeeController.js - CRUD for employees.
 */
const Employee = require('../models/Employee');
const Asset = require('../models/Asset');
const HttpError = require('../utils/httpError');
const { serializeEmployee, dateOnly } = require('../utils/serialize');
const { clean, validateEmployee, parseId, escapeRegex, assertValid } = require('../utils/validate');

async function findEmployeeOr404(id) {
  const employee = await Employee.findById(id).lean();
  if (!employee) throw new HttpError(404, 'Employee not found.');
  return employee;
}

// GET /api/employees?search=&department=
// $lookup counts how many assets each employee holds
// (employees with no assets still appear, with asset_count = 0).
async function listEmployees(req, res) {
  const match = {};

  const search = clean(req.query.search);
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    match.$or = [{ name: pattern }, { email: pattern }];
  }
  const department = clean(req.query.department);
  if (department) match.department = department;

  const rows = await Employee.aggregate([
    { $match: match },
    { $lookup: { from: 'assets', localField: '_id', foreignField: 'assigned_to', as: 'assets' } },
    { $addFields: { asset_count: { $size: '$assets' } } },
    { $project: { assets: 0 } }, // drop the joined array, we only needed its size
    { $sort: { name: 1 } },
  ]);
  res.json({ data: rows.map(serializeEmployee) });
}

// GET /api/employees/:id   (employee + the devices assigned to them)
async function getEmployee(req, res) {
  const id = parseId(req.params.id);
  const employee = await findEmployeeOr404(id);

  const assets = await Asset.find({ assigned_to: id }).sort({ asset_tag: 1 }).lean();
  res.json({
    data: {
      ...serializeEmployee(employee),
      assets: assets.map((a) => ({
        asset_id: String(a._id),
        asset_tag: a.asset_tag,
        category: a.category,
        brand_model: a.brand_model,
        serial_no: a.serial_no,
        status: a.status,
        warranty_end: dateOnly(a.warranty_end),
      })),
    },
  });
}

// POST /api/employees
async function createEmployee(req, res) {
  const { errors, data } = validateEmployee(req.body);
  assertValid(errors);
  const employee = await Employee.create(data);
  res.status(201).json({ message: 'Employee created.', data: serializeEmployee(employee.toObject()) });
}

// PUT /api/employees/:id
async function updateEmployee(req, res) {
  const id = parseId(req.params.id);
  const { errors, data } = validateEmployee(req.body);
  assertValid(errors);

  const result = await Employee.updateOne({ _id: id }, { $set: data }, { runValidators: true });
  if (result.matchedCount === 0) throw new HttpError(404, 'Employee not found.');
  const employee = await findEmployeeOr404(id);
  res.json({ message: 'Employee updated.', data: serializeEmployee(employee) });
}

// DELETE /api/employees/:id
// Their devices become unassigned (we clear the reference ourselves).
async function deleteEmployee(req, res) {
  const id = parseId(req.params.id);
  const result = await Employee.deleteOne({ _id: id });
  if (result.deletedCount === 0) throw new HttpError(404, 'Employee not found.');

  await Asset.updateMany({ assigned_to: id }, { $set: { assigned_to: null } });
  res.json({ message: 'Employee deleted. Their devices are now unassigned.' });
}

module.exports = { listEmployees, getEmployee, createEmployee, updateEmployee, deleteEmployee };
