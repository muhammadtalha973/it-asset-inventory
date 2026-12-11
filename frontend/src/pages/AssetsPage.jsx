import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import useDebounce from '../hooks/useDebounce';
import Icon from '../components/Icon';
import { ConfirmDialog } from '../components/Modal';
import AssetFormModal from '../components/AssetFormModal';
import AssignModal from '../components/AssignModal';
import ImportModal from '../components/ImportModal';
import { Avatar, CategoryIcon, EmptyState, ErrorState, LoadingState, PageHeader, Pagination, StatusBadge } from '../components/ui';
import { CATEGORIES, DEPARTMENTS, STATUSES } from '../utils/constants';
import { exportToExcel } from '../utils/excel';
import { daysUntil, formatCurrency, formatDate } from '../utils/format';

const PAGE_SIZE = 10;

// Columns for "Export to Excel"
const EXPORT_COLUMNS = [
  { key: 'asset_tag', label: 'Asset Tag' },
  { key: 'category', label: 'Category' },
  { key: 'brand_model', label: 'Brand / Model' },
  { key: 'serial_no', label: 'Serial No' },
  { key: 'status', label: 'Status' },
  { key: 'employee_name', label: 'Assigned To' },
  { key: 'department', label: 'Department' },
  { key: 'purchase_date', label: 'Purchase Date' },
  { key: 'purchase_price', label: 'Purchase Price (PKR)' },
  { key: 'warranty_end', label: 'Warranty End' },
  { key: 'notes', label: 'Notes' },
];

function WarrantyCell({ date }) {
  if (!date) return <span className="text-slate-400">—</span>;
  const days = daysUntil(date);
  let note = null;
  if (days < 0) note = <span className="block text-xs text-slate-400">expired</span>;
  else if (days <= 30) note = <span className="block text-xs font-medium text-red-600">{days} day(s) left</span>;
  return <span className="whitespace-nowrap">{formatDate(date)}{note}</span>;
}

export default function AssetsPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  // Filters come from the URL
  const filters = {
    search: params.get('search') || '',
    category: params.get('category') || '',
    status: params.get('status') || '',
    department: params.get('department') || '',
  };
  const page = Number(params.get('page')) || 1;

  const [searchText, setSearchText] = useState(filters.search);
  const debouncedSearch = useDebounce(searchText);

  const [result, setResult] = useState(null); // { data, pagination }
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState(DEPARTMENTS);
  const [exporting, setExporting] = useState(false);

  // Which dialog is open: { type: 'form' | 'assign' | 'delete' | 'import', asset }
  const [dialog, setDialog] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const closeDialog = () => setDialog(null);

  // Shortcuts from the dashboard: /assets?action=add or ?action=import
  useEffect(() => {
    const action = params.get('action');
    if (action === 'add') setDialog({ type: 'form', asset: null });
    if (action === 'import') setDialog({ type: 'import' });
    if (action) {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('action');
        return next;
      }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Change one filter and go back to page 1 */
  const updateParam = useCallback(
    (key, value) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          if (key !== 'page') next.delete('page');
          return next;
        },
        { replace: key === 'search' }
      );
    },
    [setParams]
  );

  // When the user stops typing, put the search text in the URL.
  // Runs ONLY when the debounced text changes (not when other filters change),
  // and compares with the latest URL inside the updater, so "Clear" can't be undone
  // by a late debounce.
  useEffect(() => {
    const value = debouncedSearch.trim();
    setParams(
      (prev) => {
        if ((prev.get('search') || '') === value) return prev;
        const next = new URLSearchParams(prev);
        if (value) next.set('search', value);
        else next.delete('search');
        next.delete('page');
        return next;
      },
      { replace: true }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Everything in the URL except 'action' is a filter for the API
  const queryString = (() => {
    const q = new URLSearchParams(params);
    q.delete('action');
    return q.toString();
  })();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams(queryString);
      query.set('pageSize', PAGE_SIZE);
      const { data } = await api.get(`/assets?${query}`);
      setResult(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    load();
  }, [load]);

  // Departments for the filter: suggestions + whatever exists in the database
  useEffect(() => {
    api
      .get('/employees')
      .then(({ data }) => {
        const fromDb = data.data.map((e) => e.department).filter(Boolean);
        setDepartments([...new Set([...DEPARTMENTS, ...fromDb])].sort());
      })
      .catch(() => {}); // the filter still works with the default list
  }, []);

  const hasFilters = Object.values(filters).some(Boolean);
  const clearFilters = () => {
    setSearchText('');
    setParams({});
  };

  const onExport = async () => {
    setExporting(true);
    try {
      const query = new URLSearchParams(queryString);
      query.delete('page');
      query.set('all', 'true'); // every row that matches the filters, not just this page
      const { data } = await api.get(`/assets?${query}`);
      if (data.data.length === 0) {
        toast.info('Nothing to export for these filters.');
        return;
      }
      await exportToExcel(data.data, EXPORT_COLUMNS, 'assets', 'Assets');
      toast.success(`Exported ${data.data.length} asset(s).`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const onUnassign = async (asset) => {
    try {
      const { data } = await api.put(`/assets/${asset.asset_id}/unassign`);
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      const { data } = await api.delete(`/assets/${dialog.asset.asset_id}`);
      toast.success(data.message);
      closeDialog();
      // If we deleted the last row on this page, step back one page
      if (result.data.length === 1 && page > 1) updateParam('page', String(page - 1));
      else load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const assets = result?.data || [];

  return (
    <>
      <PageHeader
        title="Assets"
        subtitle="All IT equipment, who has it, and its condition"
        actions={
          <>
            <button className="btn-secondary" onClick={() => setDialog({ type: 'import' })}>
              <Icon name="upload" className="h-4 w-4" /> Import
            </button>
            <button className="btn-secondary" onClick={onExport} disabled={exporting || !result?.pagination.total}>
              <Icon name="download" className="h-4 w-4" /> {exporting ? 'Exporting...' : 'Export to Excel'}
            </button>
            <button className="btn-primary" onClick={() => setDialog({ type: 'form', asset: null })}>
              <Icon name="plus" className="h-4 w-4" /> Add asset
            </button>
          </>
        }
      />

      <div className="card">
        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              className="input pl-9"
              placeholder="Search tag, model, serial or employee..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              aria-label="Search assets"
            />
          </div>
          <select className="input" value={filters.category} onChange={(e) => updateParam('category', e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="input" value={filters.status} onChange={(e) => updateParam('status', e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="input" value={filters.department} onChange={(e) => updateParam('department', e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {departments.map((d) => <option key={d}>{d}</option>)}
            <option value="Unassigned">Unassigned</option>
          </select>
          {/* Only shown when a filter is active; on two-column screens it sits on the right */}
          {hasFilters && (
            <button className="btn-ghost justify-self-end sm:col-span-2 xl:col-span-1" onClick={clearFilters}>
              <Icon name="x" className="h-4 w-4" /> Clear
            </button>
          )}
        </div>

        {/* Table */}
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : loading && !result ? (
          <LoadingState label="Loading assets..." />
        ) : assets.length === 0 ? (
          <EmptyState
            title={hasFilters ? 'No assets match these filters' : 'No assets yet'}
            message={hasFilters ? 'Try a different search or clear the filters.' : 'Add your first asset or import them from Excel.'}
            action={
              hasFilters ? (
                <button className="btn-secondary" onClick={clearFilters}>Clear filters</button>
              ) : (
                <button className="btn-primary" onClick={() => setDialog({ type: 'form', asset: null })}>Add asset</button>
              )
            }
          />
        ) : (
          <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-50' : ''}`}>
            <table className="min-w-full text-sm">
              <thead className="bg-white">
                <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                  <th scope="col" className="px-4 py-3">Asset</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Assigned to</th>
                  {/* Less important columns appear only on wide screens (all fields are on the details page) */}
                  <th scope="col" className="hidden px-4 py-3 xl:table-cell">Warranty</th>
                  <th scope="col" className="hidden px-4 py-3 text-right 2xl:table-cell">Price</th>
                  {/* Sticky: the actions stay visible even when the table scrolls sideways */}
                  <th scope="col" className="sticky right-0 bg-white px-4 py-3 text-right shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.12)]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((a) => (
                  <tr key={a.asset_id} className="group transition-colors hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <CategoryIcon category={a.category} size="sm" />
                        <div className="min-w-0">
                          <Link to={`/assets/${a.asset_id}`} className="font-semibold text-slate-900 hover:text-brand-700">
                            {a.asset_tag}
                          </Link>
                          <p className="max-w-60 truncate text-xs text-slate-500">
                            {a.category}{a.brand_model ? ` · ${a.brand_model}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-4 py-3">
                      {a.employee_name ? (
                        <div className="flex items-center gap-2.5">
                          <Avatar name={a.employee_name} size="sm" />
                          <div>
                            <p className="whitespace-nowrap text-slate-800">{a.employee_name}</p>
                            <p className="text-xs text-slate-500">{a.department}</p>
                          </div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-400">
                          <span className="h-7 w-7 rounded-full border border-dashed border-slate-300" aria-hidden="true" />
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-700 xl:table-cell"><WarrantyCell date={a.warranty_end} /></td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700 2xl:table-cell">{formatCurrency(a.purchase_price)}</td>
                    <td className="sticky right-0 bg-white px-3 py-3 shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.12)] transition-colors group-hover:bg-slate-50">
                      <div className="flex justify-end gap-0.5">
                        <Link to={`/assets/${a.asset_id}`} className="btn-ghost" title="View details" aria-label={`View ${a.asset_tag}`}>
                          <Icon name="eye" className="h-4 w-4" />
                        </Link>
                        <button className="btn-ghost" title="Edit" aria-label={`Edit ${a.asset_tag}`} onClick={() => setDialog({ type: 'form', asset: a })}>
                          <Icon name="edit" className="h-4 w-4" />
                        </button>
                        {a.assigned_to ? (
                          <button className="btn-ghost" title="Unassign" aria-label={`Unassign ${a.asset_tag}`} onClick={() => onUnassign(a)}>
                            <Icon name="unassign" className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            className="btn-ghost"
                            title={a.status === 'Working' ? 'Assign' : 'Only Working assets can be assigned'}
                            aria-label={`Assign ${a.asset_tag}`}
                            onClick={() => setDialog({ type: 'assign', asset: a })}
                            disabled={a.status !== 'Working'}
                          >
                            <Icon name="assign" className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          className="btn-ghost hover:bg-red-50 hover:text-red-600"
                          title="Delete"
                          aria-label={`Delete ${a.asset_tag}`}
                          onClick={() => setDialog({ type: 'delete', asset: a })}
                        >
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result && assets.length > 0 && (
          <Pagination {...result.pagination} onPageChange={(p) => updateParam('page', String(p))} />
        )}
      </div>

      <AssetFormModal
        open={dialog?.type === 'form'}
        asset={dialog?.asset}
        onClose={closeDialog}
        onSaved={() => {
          closeDialog();
          load();
        }}
      />
      <AssignModal
        open={dialog?.type === 'assign'}
        asset={dialog?.asset}
        onClose={closeDialog}
        onAssigned={() => {
          closeDialog();
          load();
        }}
      />
      <ImportModal open={dialog?.type === 'import'} onClose={closeDialog} onImported={load} />
      <ConfirmDialog
        open={dialog?.type === 'delete'}
        title="Delete asset?"
        message={
          dialog?.type === 'delete'
            ? `${dialog.asset.asset_tag} and its repair history will be permanently deleted. Tip: set the status to "Retired" instead if you want to keep its history.`
            : ''
        }
        busy={deleting}
        onConfirm={onDelete}
        onCancel={closeDialog}
      />
    </>
  );
}
