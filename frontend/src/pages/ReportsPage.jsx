import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import Icon from '../components/Icon';
import { DataTable, ErrorState, LoadingState, PageHeader, StatusBadge } from '../components/ui';
import { exportToExcel } from '../utils/excel';
import { formatCurrency, formatDate, formatNumber } from '../utils/format';

const assetLink = (r) => (
  <Link to={`/assets/${r.asset_id}`} className="whitespace-nowrap font-medium text-brand-700 hover:underline">{r.asset_tag}</Link>
);
const money = (key) => ({ align: 'right', render: (r) => formatCurrency(r[key]) });

/** Summary shown as tiles (the same rows are used for the Excel export) */
function SummaryTiles({ rows }) {
  return (
    <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">
      {rows.map((r) => (
        <div key={r.metric} className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-100">
          <p className="text-xs font-medium text-slate-500">{r.metric}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
            {r.type === 'money' ? formatCurrency(r.value) : formatNumber(r.value)}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Turn the summary object into Metric / Value rows */
function summaryToRows(s) {
  return [
    { metric: 'Total assets', value: s.total_assets, type: 'count' },
    { metric: 'Total asset value', value: s.total_value, type: 'money' },
    ...s.by_status.map((x) => ({ metric: `Status: ${x.status}`, value: x.asset_count, type: 'count' })),
    ...s.by_category.map((x) => ({ metric: `Category: ${x.category}`, value: x.asset_count, type: 'count' })),
    { metric: 'Repairs recorded', value: s.total_repairs, type: 'count' },
    { metric: 'Open repairs', value: s.open_repairs, type: 'count' },
    { metric: 'Total repair cost', value: s.total_repair_cost, type: 'money' },
    { metric: 'Warranty expiring in 30 days', value: s.warranty_expiring_30, type: 'count' },
  ];
}

/**
 * One entry per report endpoint. `columns` drives both the table and the
 * Excel export (exportValue lets the file keep raw numbers, not "Rs 1,000").
 */
const REPORTS = [
  {
    key: 'summary',
    icon: 'pie',
    label: 'Summary',
    endpoint: '/reports/summary',
    description: 'Counts by status and category, total asset value and total repair cost.',
    toRows: (data) => summaryToRows(data.data),
    columns: [
      { key: 'metric', label: 'Metric' },
      {
        key: 'value',
        label: 'Value',
        align: 'right',
        render: (r) => (r.type === 'money' ? formatCurrency(r.value) : formatNumber(r.value)),
      },
    ],
  },
  {
    key: 'warranty',
    icon: 'shield',
    label: 'Warranty expiring',
    endpoint: '/reports/warranty-expiring',
    hasDays: true,
    description: 'Assets (not retired) whose warranty ends within the selected number of days.',
    columns: [
      { key: 'asset_tag', label: 'Asset tag', render: assetLink, exportValue: (r) => r.asset_tag },
      { key: 'category', label: 'Category' },
      { key: 'brand_model', label: 'Brand / model' },
      { key: 'employee_name', label: 'Assigned to', render: (r) => r.employee_name || '—' },
      { key: 'department', label: 'Department', render: (r) => r.department || '—' },
      { key: 'warranty_end', label: 'Warranty end', render: (r) => <span className="whitespace-nowrap">{formatDate(r.warranty_end)}</span> },
      {
        key: 'days_left',
        label: 'Days left',
        align: 'right',
        render: (r) => <span className={r.days_left <= 7 ? 'font-semibold text-red-600' : ''}>{r.days_left}</span>,
      },
    ],
  },
  {
    key: 'repair-costs',
    icon: 'wrench',
    label: 'Repair costs',
    endpoint: '/reports/repair-costs',
    description: 'Total repair cost per asset, highest first. Compare with the purchase price to spot assets worth replacing.',
    columns: [
      { key: 'asset_tag', label: 'Asset tag', render: assetLink, exportValue: (r) => r.asset_tag },
      { key: 'category', label: 'Category' },
      { key: 'brand_model', label: 'Brand / model' },
      { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} />, exportValue: (r) => r.status },
      { key: 'repair_count', label: 'Repairs', align: 'right' },
      { key: 'last_repair_date', label: 'Last repair', render: (r) => <span className="whitespace-nowrap">{r.last_repair_date ? formatDate(r.last_repair_date) : 'Open'}</span>, exportValue: (r) => r.last_repair_date || 'Open' },
      { key: 'purchase_price', label: 'Purchase price', ...money('purchase_price') },
      { key: 'total_repair_cost', label: 'Total repair cost', ...money('total_repair_cost') },
    ],
  },
  {
    key: 'unassigned',
    icon: 'archive',
    label: 'Unassigned',
    endpoint: '/reports/unassigned',
    description: 'Working assets that are not assigned to anyone (available stock).',
    columns: [
      { key: 'asset_tag', label: 'Asset tag', render: assetLink, exportValue: (r) => r.asset_tag },
      { key: 'category', label: 'Category' },
      { key: 'brand_model', label: 'Brand / model' },
      { key: 'serial_no', label: 'Serial no' },
      { key: 'warranty_end', label: 'Warranty end', render: (r) => <span className="whitespace-nowrap">{formatDate(r.warranty_end)}</span> },
      { key: 'notes', label: 'Notes', render: (r) => r.notes || '—' },
      { key: 'purchase_price', label: 'Price', ...money('purchase_price') },
    ],
  },
  {
    key: 'by-department',
    icon: 'building',
    label: 'By department',
    endpoint: '/reports/by-department',
    description: 'Number and value of active (non-retired) assets held by each department.',
    columns: [
      { key: 'department', label: 'Department', render: (r) => <span className="font-medium text-slate-900">{r.department}</span>, exportValue: (r) => r.department },
      { key: 'employees_with_assets', label: 'Employees with devices', align: 'right' },
      { key: 'asset_count', label: 'Assets', align: 'right' },
      { key: 'total_value', label: 'Total value', ...money('total_value') },
    ],
  },
];

const DAY_OPTIONS = [30, 60, 90, 180, 365];

export default function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const report = REPORTS.find((r) => r.key === params.get('tab')) || REPORTS[0];
  const days = Number(params.get('days')) || 30;

  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setRows(null);
    setError('');
    try {
      const { data } = await api.get(report.endpoint, { params: report.hasDays ? { days } : undefined });
      setRows(report.toRows ? report.toRows(data) : data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [report, days]);

  useEffect(() => {
    load();
  }, [load]);

  const selectTab = (key) => setParams(key === 'warranty' ? { tab: key, days: String(days) } : { tab: key });

  const onExport = () => {
    const name = report.hasDays ? `report-${report.key}-${days}-days` : `report-${report.key}`;
    exportToExcel(rows, report.columns, name, report.label);
  };

  return (
    <>
      <PageHeader title="Reports" subtitle="Ready-made reports from the database. Every report can be exported to Excel." />

      {/* Tabs (scroll sideways on small screens) */}
      <div className="mb-4 overflow-x-auto pb-1">
        <nav className="flex min-w-max gap-1 rounded-2xl bg-white p-1.5 shadow-(--shadow-card)" role="tablist" aria-label="Reports">
          {REPORTS.map((r) => (
            <button
              key={r.key}
              role="tab"
              aria-selected={r.key === report.key}
              onClick={() => selectTab(r.key)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                r.key === report.key
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon name={r.icon} className="h-4 w-4" />
              {r.label}
            </button>
          ))}
        </nav>
      </div>

      <section className="card" role="tabpanel">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Icon name={report.icon} className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-slate-900">{report.label}</h2>
              <p className="text-sm text-slate-500">{report.description}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {report.hasDays && (
              <select
                className="input w-auto"
                value={days}
                onChange={(e) => setParams({ tab: report.key, days: e.target.value })}
                aria-label="Days ahead"
              >
                {DAY_OPTIONS.map((d) => <option key={d} value={d}>Next {d} days</option>)}
              </select>
            )}
            <button className="btn-secondary" onClick={onExport} disabled={!rows?.length}>
              <Icon name="download" className="h-4 w-4" /> Export to Excel
            </button>
          </div>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !rows ? (
          <LoadingState label="Running report..." />
        ) : report.key === 'summary' ? (
          <SummaryTiles rows={rows} />
        ) : (
          <>
            <DataTable
              columns={report.columns}
              rows={rows}
              rowKey={(r) => r.asset_id ?? r.department ?? r.metric}
              emptyTitle="Nothing to report"
              emptyMessage="No rows match this report right now."
            />
            {rows.length > 0 && (
              <p className="border-t border-slate-100 px-5 py-3 text-sm text-slate-500">{rows.length} row(s)</p>
            )}
          </>
        )}
      </section>
    </>
  );
}
