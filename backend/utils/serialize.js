/**
 * serialize.js - turn MongoDB documents into the JSON the frontend expects.
 *
 * MongoDB stores ids as ObjectId (_id) and dates as Date objects.
 * The API sends:  asset_id / emp_id / log_id as strings,
 *                 dates as 'YYYY-MM-DD' text (no timezone surprises).
 */

const str = (id) => (id ? String(id) : null);

/** Date -> 'YYYY-MM-DD' */
function dateOnly(d) {
  return d ? new Date(d).toISOString().slice(0, 10) : null;
}

/** Date -> 'YYYY-MM-DD HH:MM' (UTC) */
function dateTime(d) {
  return d ? new Date(d).toISOString().slice(0, 16).replace('T', ' ') : null;
}

/**
 * An asset. `employee` is the joined employee document (from $lookup),
 * or undefined/null when the asset is not assigned.
 */
function serializeAsset(a) {
  const employee = a.employee || null;
  return {
    asset_id: str(a._id),
    asset_tag: a.asset_tag,
    category: a.category,
    brand_model: a.brand_model ?? null,
    serial_no: a.serial_no ?? null,
    purchase_date: dateOnly(a.purchase_date),
    purchase_price: a.purchase_price ?? null,
    warranty_end: dateOnly(a.warranty_end),
    status: a.status,
    assigned_to: str(a.assigned_to),
    employee_name: employee?.name ?? null,
    department: employee?.department ?? null,
    employee_email: employee?.email ?? null,
    notes: a.notes ?? null,
    created_at: dateTime(a.created_at),
  };
}

function serializeEmployee(e) {
  const result = {
    emp_id: str(e._id),
    name: e.name,
    department: e.department ?? null,
    email: e.email ?? null,
    created_at: dateOnly(e.created_at),
  };
  if (e.asset_count !== undefined) result.asset_count = e.asset_count;
  return result;
}

function serializeRepair(r) {
  return {
    log_id: str(r._id),
    asset_id: str(r.asset_id),
    issue: r.issue,
    repair_date: dateOnly(r.repair_date),
    cost: r.cost ?? null,
    technician: r.technician ?? null,
  };
}

module.exports = { dateOnly, dateTime, serializeAsset, serializeEmployee, serializeRepair };
