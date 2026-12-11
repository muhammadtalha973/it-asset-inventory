import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import useDebounce from '../hooks/useDebounce';
import Icon from '../components/Icon';
import Modal, { ConfirmDialog } from '../components/Modal';
import EmployeeFormModal from '../components/EmployeeFormModal';
import { Avatar, CategoryIcon, DataTable, DepartmentChip, EmptyState, ErrorState, LoadingState, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { exportToExcel } from '../utils/excel';
import { formatDate } from '../utils/format';

/** Dialog listing the devices assigned to one employee */
function EmployeeAssetsModal({ employee, onClose }) {
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!employee) return;
    setDetails(null);
    setError('');
    api
      .get(`/employees/${employee.emp_id}`)
      .then(({ data }) => setDetails(data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [employee]);

  return (
    <Modal open={Boolean(employee)} onClose={onClose} size="lg" title={employee ? `${employee.name}'s devices` : ''}>
      {employee && (
        <div className="mb-5 flex items-center gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-100">
          <Avatar name={employee.name} size="lg" />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">{employee.name}</p>
            <p className="truncate text-sm text-slate-500">
              {employee.department || 'No department'}{employee.email ? ` · ${employee.email}` : ''}
            </p>
          </div>
        </div>
      )}
      {error ? (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>
      ) : !details ? (
        <div className="flex items-center gap-2 py-6 text-sm text-slate-500"><Spinner /> Loading devices...</div>
      ) : details.assets.length === 0 ? (
        <EmptyState title="No devices assigned" message="Assign a device from the Assets page." />
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {details.assets.map((a) => (
            <li key={a.asset_id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-slate-50">
              <CategoryIcon category={a.category} size="sm" />
              <div className="min-w-0 flex-1">
                <Link to={`/assets/${a.asset_id}`} className="text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline">{a.asset_tag}</Link>
                <p className="truncate text-xs text-slate-500">{a.brand_model || a.category} · warranty {formatDate(a.warranty_end)}</p>
              </div>
              <StatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export default function EmployeesPage() {
  const toast = useToast();
  const [employees, setEmployees] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const debouncedSearch = useDebounce(search);

  const [formEmployee, setFormEmployee] = useState(undefined); // undefined = closed, null = new
  const [viewEmployee, setViewEmployee] = useState(null);
  const [deleteEmployee, setDeleteEmployee] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/employees', { params: { search: debouncedSearch || undefined } });
      setEmployees(data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  // Department filter runs in the browser (the list is small)
  const departments = useMemo(
    () => [...new Set((employees || []).map((e) => e.department).filter(Boolean))].sort(),
    [employees]
  );
  const visible = (employees || []).filter((e) => !department || e.department === department);

  const onDelete = async () => {
    setDeleting(true);
    try {
      const { data } = await api.delete(`/employees/${deleteEmployee.emp_id}`);
      toast.success(data.message);
      setDeleteEmployee(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const onExport = () => {
    exportToExcel(
      visible,
      [
        { key: 'name', label: 'Name' },
        { key: 'department', label: 'Department' },
        { key: 'email', label: 'Email' },
        { key: 'asset_count', label: 'Devices' },
        { key: 'created_at', label: 'Added On' },
      ],
      'employees',
      'Employees'
    );
  };

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: (e) => (
        <div className="flex items-center gap-3">
          <Avatar name={e.name} />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">{e.name}</p>
            <p className="truncate text-xs text-slate-500">{e.email || 'No email'}</p>
          </div>
        </div>
      ),
    },
    { key: 'department', label: 'Department', render: (e) => <DepartmentChip department={e.department} /> },
    { key: 'created_at', label: 'Added on', render: (e) => <span className="text-slate-500">{formatDate(e.created_at)}</span> },
    {
      key: 'asset_count',
      label: 'Devices',
      align: 'right',
      render: (e) => (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${e.asset_count ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>
          <Icon name="laptop" className="h-3.5 w-3.5" />
          {e.asset_count}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (e) => (
        // stopPropagation: don't also trigger the row click
        <div className="flex justify-end gap-1" onClick={(ev) => ev.stopPropagation()}>
          <button className="btn-ghost" title="Edit" aria-label={`Edit ${e.name}`} onClick={() => setFormEmployee(e)}>
            <Icon name="edit" className="h-4 w-4" />
          </button>
          <button className="btn-ghost hover:bg-red-50 hover:text-red-600" title="Delete" aria-label={`Delete ${e.name}`} onClick={() => setDeleteEmployee(e)}>
            <Icon name="trash" className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle="Click an employee to see the devices assigned to them"
        actions={
          <>
            <button className="btn-secondary" onClick={onExport} disabled={!visible.length}>
              <Icon name="download" className="h-4 w-4" /> Export to Excel
            </button>
            <button className="btn-primary" onClick={() => setFormEmployee(null)}>
              <Icon name="plus" className="h-4 w-4" /> Add employee
            </button>
          </>
        }
      />

      <div className="card">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-[2fr_1fr]">
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input type="search" className="input pl-9" placeholder="Search name or email..." value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search employees" />
          </div>
          <select className="input" value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {departments.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !employees ? (
          <LoadingState label="Loading employees..." />
        ) : (
          <DataTable
            columns={columns}
            rows={visible}
            rowKey={(e) => e.emp_id}
            onRowClick={setViewEmployee}
            emptyTitle={search || department ? 'No employees match' : 'No employees yet'}
            emptyMessage={search || department ? 'Try another search.' : 'Add your first employee.'}
          />
        )}
      </div>

      <EmployeeFormModal
        open={formEmployee !== undefined}
        employee={formEmployee}
        onClose={() => setFormEmployee(undefined)}
        onSaved={() => {
          setFormEmployee(undefined);
          load();
        }}
      />
      <EmployeeAssetsModal employee={viewEmployee} onClose={() => setViewEmployee(null)} />
      <ConfirmDialog
        open={Boolean(deleteEmployee)}
        title="Delete employee?"
        message={
          deleteEmployee
            ? `${deleteEmployee.name} will be deleted.${deleteEmployee.asset_count ? ` Their ${deleteEmployee.asset_count} device(s) will become unassigned.` : ''}`
            : ''
        }
        busy={deleting}
        onConfirm={onDelete}
        onCancel={() => setDeleteEmployee(null)}
      />
    </>
  );
}
