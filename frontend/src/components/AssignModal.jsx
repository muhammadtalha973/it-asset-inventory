/**
 * AssignModal - pick an employee for an asset.
 * The server only assigns assets whose status is 'Working'
 * (an atomic check in MongoDB); otherwise its error message is shown here.
 */
import { useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import Modal from './Modal';
import { Spinner } from './ui';

export default function AssignModal({ open, asset, onClose, onAssigned }) {
  const toast = useToast();
  const [employees, setEmployees] = useState(null);
  const [empId, setEmpId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEmpId('');
    setError('');
    setEmployees(null);
    api
      .get('/employees')
      .then(({ data }) => setEmployees(data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [open]);

  // Group employees by department for the <optgroup>s
  const grouped = useMemo(() => {
    const groups = {};
    (employees || []).forEach((e) => {
      const dept = e.department || 'No department';
      (groups[dept] ||= []).push(e);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [employees]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.put(`/assets/${asset.asset_id}/assign`, { emp_id: empId });
      toast.success(data.message);
      onAssigned(data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!asset) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={`Assign ${asset.asset_tag}`}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="assign-form" className="btn-primary" disabled={saving || !empId}>
            {saving ? 'Assigning...' : 'Assign'}
          </button>
        </>
      }
    >
      <form id="assign-form" onSubmit={onSubmit} className="space-y-4">
        <p className="text-sm text-slate-600">
          {asset.brand_model || asset.category}
          {asset.employee_name && (
            <> · currently with <strong>{asset.employee_name}</strong></>
          )}
        </p>
        {asset.status !== 'Working' && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            This asset is <strong>{asset.status}</strong>. Only Working assets can be assigned.
          </p>
        )}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {employees === null && !error ? (
          <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading employees...</div>
        ) : (
          <div>
            <label htmlFor="emp" className="label">Employee</label>
            <select id="emp" className="input" value={empId} onChange={(e) => setEmpId(e.target.value)} required>
              <option value="">Select an employee...</option>
              {grouped.map(([dept, list]) => (
                <optgroup key={dept} label={dept}>
                  {list.map((emp) => (
                    <option key={emp.emp_id} value={emp.emp_id}>
                      {emp.name} ({emp.asset_count} device{emp.asset_count === 1 ? '' : 's'})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}
      </form>
    </Modal>
  );
}
