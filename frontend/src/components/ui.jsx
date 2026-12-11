/**
 * ui.jsx - small building blocks shared by every page.
 */
import Icon from './Icon';

/** Spinning circle */
export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin text-brand-600 ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
      <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Full-width loading placeholder */
export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-sm text-slate-500" role="status">
      <Spinner className="h-7 w-7" />
      {label}
    </div>
  );
}

/** Shown when a list has no rows */
export function EmptyState({ icon = 'archive', title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400 ring-8 ring-slate-50">
        <Icon name={icon} className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Shown when loading failed, with a retry button */
export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-500 ring-8 ring-red-50/50">
        <Icon name="alert" className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">Could not load data</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>
      {onRetry && (
        <button className="btn-secondary mt-5" onClick={onRetry}>
          <Icon name="refresh" className="h-4 w-4" /> Try again
        </button>
      )}
    </div>
  );
}

/** Page title + optional subtitle + buttons on the right */
export function PageHeader({ title, subtitle, actions, children }) {
  return (
    <div className="mb-6 flex animate-fade-up flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {children}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Card section title row */
export function CardHeader({ title, subtitle, icon, actions }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
            <Icon name={icon} className="h-[18px] w-[18px]" />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actions}
    </div>
  );
}

/** Coloured pill for an asset status (text + dot, never colour alone) */
const BADGE_STYLES = {
  Working: 'bg-green-50 text-green-700 ring-green-600/20',
  'Under Repair': 'bg-amber-50 text-amber-800 ring-amber-600/30',
  Retired: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};
const DOT_STYLES = {
  Working: 'bg-green-600',
  'Under Repair': 'bg-amber-500',
  Retired: 'bg-slate-400',
};

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        BADGE_STYLES[status] || BADGE_STYLES.Retired
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[status] || DOT_STYLES.Retired}`} />
      {status}
    </span>
  );
}

/** Small "Open" pill for repairs without a date */
export function OpenBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/30">
      <Icon name="clock" className="h-3 w-3" strokeWidth={2.2} /> Open
    </span>
  );
}

/** Icon tile for a device category (Laptop, Printer, ...) */
const CATEGORY_ICONS = {
  Laptop: 'laptop',
  Desktop: 'desktop',
  Printer: 'printer',
  UPS: 'ups',
  Router: 'router',
  Other: 'chip',
};

export function CategoryIcon({ category, size = 'md' }) {
  const box = size === 'lg' ? 'h-14 w-14 rounded-2xl' : size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';
  const icon = size === 'lg' ? 'h-7 w-7' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <div className={`grid shrink-0 place-items-center bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100 ${box}`} title={category}>
      <Icon name={CATEGORY_ICONS[category] || 'chip'} className={icon} />
    </div>
  );
}

/** Round avatar with initials; the colour is picked from the name so it stays stable */
const AVATAR_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-800',
  'bg-violet-100 text-violet-700',
  'bg-rose-100 text-rose-700',
  'bg-cyan-100 text-cyan-800',
];

export function Avatar({ name = '?', size = 'md' }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  const hash = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const dims = size === 'lg' ? 'h-12 w-12 text-base' : size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-9 w-9 text-xs';
  return (
    <div className={`grid shrink-0 place-items-center rounded-full font-semibold ${dims} ${AVATAR_COLORS[hash % AVATAR_COLORS.length]}`} aria-hidden="true">
      {initials || '?'}
    </div>
  );
}

/** Department label */
export function DepartmentChip({ department }) {
  if (!department) return <span className="text-slate-400">—</span>;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
      <Icon name="building" className="h-3 w-3 text-slate-400" strokeWidth={2} />
      {department}
    </span>
  );
}

/**
 * Simple responsive table.
 * columns: [{ key, label, render?: (row) => node, align?: 'right', className? }]
 */
export function DataTable({ columns, rows, rowKey, onRowClick, emptyTitle = 'No data', emptyMessage }) {
  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} message={emptyMessage} />;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur">
          <tr className="border-b border-slate-200">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`whitespace-nowrap px-4 py-3 text-xs font-medium uppercase tracking-wider text-slate-500 ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, index) => (
            <tr
              key={rowKey ? rowKey(row) : index}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors ${onRowClick ? 'cursor-pointer hover:bg-brand-50/40' : 'hover:bg-slate-50/70'}`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3 align-middle text-slate-700 ${col.align === 'right' ? 'text-right tabular-nums' : ''} ${
                    col.className || ''
                  }`}
                >
                  {col.render ? col.render(row) : (row[col.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Previous / next page controls with numbered pages */
export function Pagination({ page, totalPages, total, pageSize, onPageChange }) {
  if (!total) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  // Show at most 5 page numbers around the current page
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row">
      <p className="text-sm text-slate-500">
        Showing <span className="font-medium text-slate-800">{from}</span>–<span className="font-medium text-slate-800">{to}</span> of{' '}
        <span className="font-medium text-slate-800">{total}</span>
      </p>
      <nav className="flex items-center gap-1" aria-label="Pagination">
        <button className="btn-ghost h-8 w-8 p-0" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <Icon name="chevronLeft" className="h-4 w-4" />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`h-8 min-w-8 rounded-lg px-2 text-sm font-medium tabular-nums transition-colors ${
              p === page ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {p}
          </button>
        ))}
        <button className="btn-ghost h-8 w-8 p-0" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          <Icon name="chevronRight" className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
}
