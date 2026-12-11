/**
 * AssetFormModal - add a new asset or edit an existing one.
 * Pass `asset` to edit; leave it null to create.
 */
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import Modal from './Modal';
import { CATEGORIES, STATUSES } from '../utils/constants';

const EMPTY = {
  asset_tag: '',
  category: 'Laptop',
  brand_model: '',
  serial_no: '',
  purchase_date: '',
  purchase_price: '',
  warranty_end: '',
  status: 'Working',
  notes: '',
};

/** Turn an asset from the API into form values (null -> '') */
function toForm(asset) {
  if (!asset) return EMPTY;
  return Object.fromEntries(Object.keys(EMPTY).map((k) => [k, asset[k] ?? '']));
}

export default function AssetFormModal({ open, asset, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(asset);

  // Reset the form each time the dialog opens
  useEffect(() => {
    if (open) {
      setForm(toForm(asset));
      setErrors([]);
    }
  }, [open, asset]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    try {
      const { data } = isEdit
        ? await api.put(`/assets/${asset.asset_id}`, form)
        : await api.post('/assets', form);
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
      size="lg"
      title={isEdit ? `Edit ${asset.asset_tag}` : 'Add asset'}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="asset-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Add asset'}
          </button>
        </>
      }
    >
      <form id="asset-form" onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {errors.length > 0 && (
          <ul role="alert" className="list-inside list-disc rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">
            {errors.map((msg) => <li key={msg}>{msg}</li>)}
          </ul>
        )}

        <div>
          <label className="label" htmlFor="asset_tag">Asset tag *</label>
          <input id="asset_tag" className="input uppercase" placeholder="IT-LAP-011" value={form.asset_tag} onChange={set('asset_tag')} required maxLength={30} />
        </div>
        <div>
          <label className="label" htmlFor="category">Category *</label>
          <select id="category" className="input" value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="brand_model">Brand / model</label>
          <input id="brand_model" className="input" placeholder="Dell Latitude 5420" value={form.brand_model} onChange={set('brand_model')} maxLength={100} />
        </div>
        <div>
          <label className="label" htmlFor="serial_no">Serial number</label>
          <input id="serial_no" className="input" value={form.serial_no} onChange={set('serial_no')} maxLength={50} />
        </div>
        <div>
          <label className="label" htmlFor="purchase_date">Purchase date</label>
          <input id="purchase_date" type="date" className="input" value={form.purchase_date} onChange={set('purchase_date')} />
        </div>
        <div>
          <label className="label" htmlFor="purchase_price">Purchase price (PKR)</label>
          <input id="purchase_price" type="number" min="0" step="0.01" className="input" value={form.purchase_price} onChange={set('purchase_price')} />
        </div>
        <div>
          <label className="label" htmlFor="warranty_end">Warranty ends</label>
          <input id="warranty_end" type="date" className="input" value={form.warranty_end} onChange={set('warranty_end')} />
        </div>
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select id="status" className="input" value={form.status} onChange={set('status')}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          {isEdit && form.status === 'Retired' && asset.assigned_to && (
            <p className="mt-1 text-xs text-amber-700">Retiring will unassign it from {asset.employee_name}.</p>
          )}
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="notes">Notes</label>
          <textarea id="notes" rows={3} className="input" value={form.notes} onChange={set('notes')} maxLength={500} />
        </div>
      </form>
    </Modal>
  );
}
