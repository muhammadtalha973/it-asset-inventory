/**
 * EmployeeFormModal - add or edit an employee.
 */
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import Modal from './Modal';
import { DEPARTMENTS } from '../utils/constants';

const EMPTY = { name: '', department: '', email: '' };

export default function EmployeeFormModal({ open, employee, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(employee);

  useEffect(() => {
    if (open) {
      setForm(employee ? { name: employee.name, department: employee.department || '', email: employee.email || '' } : EMPTY);
      setErrors([]);
    }
  }, [open, employee]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    try {
      const { data } = isEdit
        ? await api.put(`/employees/${employee.emp_id}`, form)
        : await api.post('/employees', form);
      toast.success(data.message);
      onSaved(data.data);
    } catch (err) {
      const details = err.response?.data?.details;
      setErrors(details?.length ? details : [getErrorMessage(err)]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={isEdit ? 'Edit employee' : 'Add employee'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="employee-form" className="btn-primary" disabled={saving || !form.name.trim()}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Add employee'}
          </button>
        </>
      }
    >
      <form id="employee-form" onSubmit={onSubmit} className="space-y-4">
        {errors.length > 0 && (
          <ul role="alert" className="list-inside list-disc rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {errors.map((m) => <li key={m}>{m}</li>)}
          </ul>
        )}
        <div>
          <label className="label" htmlFor="emp-name">Full name *</label>
          <input id="emp-name" className="input" value={form.name} onChange={set('name')} required maxLength={100} />
        </div>
        <div>
          <label className="label" htmlFor="emp-dept">Department</label>
          {/* datalist = free text with suggestions */}
          <input id="emp-dept" className="input" list="dept-options" value={form.department} onChange={set('department')} maxLength={50} />
          <datalist id="dept-options">
            {DEPARTMENTS.map((d) => <option key={d} value={d} />)}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="emp-email">Email</label>
          <input id="emp-email" type="email" className="input" value={form.email} onChange={set('email')} maxLength={150} placeholder="name@company.local" />
        </div>
      </form>
    </Modal>
  );
}
