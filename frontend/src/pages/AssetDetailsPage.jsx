import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import Icon from '../components/Icon';
import { ConfirmDialog } from '../components/Modal';
import AssetFormModal from '../components/AssetFormModal';
import AssignModal from '../components/AssignModal';
import { Avatar, CardHeader, CategoryIcon, EmptyState, ErrorState, LoadingState, OpenBadge, StatusBadge } from '../components/ui';
import { daysUntil, formatCurrency, formatDate, todayISO } from '../utils/format';

const EMPTY_REPAIR = { issue: '', repair_date: '', cost: '', technician: '' };

function InfoItem({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-slate-900">{children || <span className="font-normal text-slate-400">—</span>}</dd>
    </div>
  );
}

/** Small number tile in the header card */
function Kpi({ icon, label, value, note, noteClass = 'text-slate-500' }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-100">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon name={icon} className="h-4 w-4" /> {label}
      </div>
      <p className="mt-1.5 text-lg font-semibold tabular-nums text-slate-900">{value}</p>
      {note && <p className={`text-xs ${noteClass}`}>{note}</p>}
    </div>
  );
}

/** "3 yr 2 mo" since a 'YYYY-MM-DD' date */
function ageSince(date) {
  if (!date) return '—';
  const [y, m] = date.split('-').map(Number);
  const now = new Date();
  const months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
  if (months < 1) return 'New';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && `${years} yr`, rest && `${rest} mo`].filter(Boolean).join(' ');
}

export default function AssetDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [asset, setAsset] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // 'edit' | 'assign' | 'delete'
  const [busy, setBusy] = useState(false);

  const [repair, setRepair] = useState(EMPTY_REPAIR);
  const [repairErrors, setRepairErrors] = useState([]);
  const [savingRepair, setSavingRepair] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get(`/assets/${id}`);
      setAsset(data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="card">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }
  if (!asset) return <LoadingState label="Loading asset..." />;

  const totalRepairCost = asset.repairs.reduce((sum, r) => sum + (r.cost || 0), 0);
  const warrantyDays = daysUntil(asset.warranty_end);

  const run = async (action, successMessage) => {
    setBusy(true);
    try {
      const { data } = await action();
      toast.success(successMessage || data.message);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onUnassign = () => run(() => api.put(`/assets/${asset.asset_id}/unassign`));
  // Close an open repair: set the asset back to Working (keeps all other fields)
  const onMarkWorking = () =>
    run(() => api.put(`/assets/${asset.asset_id}`, { ...asset, status: 'Working' }), `${asset.asset_tag} is back to Working.`);

  const onDelete = async () => {
    setBusy(true);
    try {
      const { data } = await api.delete(`/assets/${asset.asset_id}`);
      toast.success(data.message);
      navigate('/assets', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  const onAddRepair = async (e) => {
    e.preventDefault();
    setSavingRepair(true);
    setRepairErrors([]);
    try {
      const { data } = await api.post('/maintenance', { ...repair, asset_id: asset.asset_id });
      toast.success(data.message);
      setRepair(EMPTY_REPAIR);
      await load(); // an open repair changes the status to Under Repair
    } catch (err) {
      const details = err.response?.data?.details;
      setRepairErrors(details?.length ? details : [getErrorMessage(err)]);
    } finally {
      setSavingRepair(false);
    }
  };

  const setRepairField = (field) => (e) => setRepair((r) => ({ ...r, [field]: e.target.value }));

  let warrantyNote = 'Not recorded';
  let warrantyClass = 'text-slate-500';
  if (asset.warranty_end) {
    if (warrantyDays < 0) warrantyNote = 'Expired';
    else {
      warrantyNote = `${warrantyDays} day(s) left`;
      warrantyClass = warrantyDays <= 30 ? 'font-medium text-red-600' : 'text-green-700';
    }
  }

  return (
    <>
      <Link to="/assets" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900">
        <Icon name="arrowLeft" className="h-4 w-4" /> Back to assets
      </Link>

      {/* Header card */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <CategoryIcon category={asset.category} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{asset.asset_tag}</h1>
                <StatusBadge status={asset.status} />
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {asset.category} · {asset.brand_model || 'No model recorded'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {asset.status === 'Under Repair' && (
              <button className="btn-secondary" onClick={onMarkWorking} disabled={busy}>
                <Icon name="checkCircle" className="h-4 w-4 text-green-600" /> Mark as Working
              </button>
            )}
            {asset.assigned_to ? (
              <button className="btn-secondary" onClick={onUnassign} disabled={busy}>
                <Icon name="unassign" className="h-4 w-4" /> Unassign
              </button>
            ) : (
              <button
                className="btn-secondary"
                onClick={() => setDialog('assign')}
                disabled={busy || asset.status !== 'Working'}
                title={asset.status !== 'Working' ? 'Only Working assets can be assigned' : undefined}
              >
                <Icon name="assign" className="h-4 w-4" /> Assign
              </button>
            )}
            <button className="btn-secondary" onClick={() => setDialog('edit')} disabled={busy}>
              <Icon name="edit" className="h-4 w-4" /> Edit
            </button>
            <button className="btn-ghost text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setDialog('delete')} disabled={busy}>
              <Icon name="trash" className="h-4 w-4" /> Delete
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon="banknote" label="Purchase price" value={formatCurrency(asset.purchase_price)} note={asset.purchase_date ? `Bought ${formatDate(asset.purchase_date)}` : null} />
          <Kpi icon="wrench" label="Repair spend" value={formatCurrency(totalRepairCost)} note={`${asset.repairs.length} repair record(s)`} />
          <Kpi icon="shield" label="Warranty" value={asset.warranty_end ? formatDate(asset.warranty_end) : '—'} note={warrantyNote} noteClass={warrantyClass} />
          <Kpi icon="calendar" label="Age" value={ageSince(asset.purchase_date)} note="Since purchase" />
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Details + history */}
        <div className="space-y-6 lg:col-span-2">
          <section className="card">
            <CardHeader title="Details" icon="file" />
            <dl className="grid grid-cols-1 gap-x-6 gap-y-5 p-5 sm:grid-cols-2 xl:grid-cols-3">
              <InfoItem label="Asset tag">{asset.asset_tag}</InfoItem>
              <InfoItem label="Category">{asset.category}</InfoItem>
              <InfoItem label="Brand / model">{asset.brand_model}</InfoItem>
              <InfoItem label="Serial number">{asset.serial_no && <span className="font-mono text-[13px]">{asset.serial_no}</span>}</InfoItem>
              <InfoItem label="Purchase date">{asset.purchase_date && formatDate(asset.purchase_date)}</InfoItem>
              <InfoItem label="Added on">{asset.created_at}</InfoItem>
              <div className="sm:col-span-2 xl:col-span-3">
                <InfoItem label="Notes">{asset.notes}</InfoItem>
              </div>
            </dl>
            {/* Assigned employee */}
            <div className="border-t border-slate-100 p-5">
              <p className="mb-3 text-xs font-medium text-slate-500">Assigned to</p>
              {asset.employee_name ? (
                <div className="flex items-center gap-3">
                  <Avatar name={asset.employee_name} size="lg" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{asset.employee_name}</p>
                    <p className="truncate text-sm text-slate-500">
                      {asset.department}
                      {asset.employee_email ? ` · ${asset.employee_email}` : ''}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">Not assigned. It is in the IT store.</p>
              )}
            </div>
          </section>

          <section className="card">
            <CardHeader
              title="Repair history"
              icon="clock"
              actions={
                <p className="text-sm text-slate-500">
                  Total <span className="font-semibold text-slate-900">{formatCurrency(totalRepairCost)}</span>
                </p>
              }
            />
            {asset.repairs.length === 0 ? (
              <EmptyState icon="wrench" title="No repairs recorded" message="Repairs you add will appear here." />
            ) : (
              // Timeline: a vertical line with one dot per repair
              <ol className="relative m-5 border-l-2 border-slate-100">
                {asset.repairs.map((r) => (
                  <li key={r.log_id} className="relative mb-6 ml-6 last:mb-0">
                    <span
                      className={`absolute -left-[33px] top-1 grid h-4 w-4 place-items-center rounded-full ring-4 ring-white ${
                        r.repair_date ? 'bg-green-500' : 'bg-amber-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">{r.issue}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {r.repair_date ? formatDate(r.repair_date) : 'Still open'} · {r.technician || 'No technician'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {!r.repair_date && <OpenBadge />}
                        <span className="text-sm font-semibold tabular-nums text-slate-900">{formatCurrency(r.cost)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Add repair */}
        <section className="card h-fit lg:sticky lg:top-6">
          <CardHeader title="Add repair" subtitle="Record a fault or a completed repair" icon="wrench" />
          <form onSubmit={onAddRepair} className="space-y-4 p-5">
            {repairErrors.length > 0 && (
              <ul role="alert" className="list-inside list-disc rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {repairErrors.map((m) => <li key={m}>{m}</li>)}
              </ul>
            )}
            <div>
              <label className="label" htmlFor="issue">Issue *</label>
              <textarea id="issue" rows={3} className="input" value={repair.issue} onChange={setRepairField('issue')} required maxLength={300} placeholder="e.g. Battery not charging" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="repair_date">Repair date</label>
                <input id="repair_date" type="date" max={todayISO()} className="input" value={repair.repair_date} onChange={setRepairField('repair_date')} />
              </div>
              <div>
                <label className="label" htmlFor="cost">Cost (PKR)</label>
                <input id="cost" type="number" min="0" step="0.01" className="input" value={repair.cost} onChange={setRepairField('cost')} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="technician">Technician</label>
              <input id="technician" className="input" value={repair.technician} onChange={setRepairField('technician')} maxLength={100} />
            </div>
            <p className="flex gap-2 rounded-xl bg-brand-50 p-3 text-xs text-brand-900">
              <Icon name="info" className="h-4 w-4 shrink-0 text-brand-600" />
              <span>Leave the date empty if the repair is still open: the asset is then marked <strong>Under Repair</strong> automatically.</span>
            </p>
            <button type="submit" className="btn-primary w-full" disabled={savingRepair || !repair.issue.trim()}>
              {savingRepair ? 'Saving...' : 'Save repair'}
            </button>
          </form>
        </section>
      </div>

      <AssetFormModal
        open={dialog === 'edit'}
        asset={asset}
        onClose={() => setDialog(null)}
        onSaved={() => {
          setDialog(null);
          load();
        }}
      />
      <AssignModal
        open={dialog === 'assign'}
        asset={asset}
        onClose={() => setDialog(null)}
        onAssigned={() => {
          setDialog(null);
          load();
        }}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        title="Delete asset?"
        message={`${asset.asset_tag} and its ${asset.repairs.length} repair record(s) will be permanently deleted.`}
        busy={busy}
        onConfirm={onDelete}
        onCancel={() => setDialog(null)}
      />
    </>
  );
}
