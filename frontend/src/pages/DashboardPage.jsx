import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import { CardHeader, CategoryIcon, ErrorState, LoadingState, OpenBadge } from '../components/ui';
import {
  CATEGORIES,
  CHART_AXIS,
  CHART_BLUE,
  CHART_GRID,
  CHART_INK,
  CHART_INK_MUTED,
  STATUS_COLORS,
} from '../utils/constants';
import { formatCurrency, formatDate, formatNumber } from '../utils/format';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const todayLabel = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

/**
 * One number in a card. `share` (0-1) draws a thin meter under the number,
 * showing this group's share of all assets.
 */
function StatCard({ label, value, hint, icon, tone, share, to }) {
  return (
    <Link
      to={to}
      className="group card flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:shadow-(--shadow-card-hover) focus-visible:outline-2 focus-visible:outline-brand-500"
    >
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className={`grid h-9 w-9 place-items-center rounded-xl ${tone.tile}`}>
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </div>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-slate-900">{formatNumber(value)}</p>
      {share !== undefined ? (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${Math.round(share * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">{Math.round(share * 100)}% of all assets</p>
        </div>
      ) : (
        <p className="mt-auto pt-3 text-xs text-slate-500">{hint}</p>
      )}
    </Link>
  );
}

/** Tooltip used by both charts */
function ChartTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const name = item.payload.category || item.payload.status;
  const count = item.value;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-medium text-slate-900">{name}</p>
      <p className="text-slate-600">
        {count} asset{count === 1 ? '' : 's'}
        {total ? ` · ${Math.round((count / total) * 100)}%` : ''}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [warranty, setWarranty] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      // Two requests at the same time
      const [summaryRes, warrantyRes] = await Promise.all([
        api.get('/reports/summary'),
        api.get('/reports/warranty-expiring', { params: { days: 30 } }),
      ]);
      setSummary(summaryRes.data.data);
      setWarranty(warrantyRes.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <div className="card"><ErrorState message={error} onRetry={load} /></div>;
  if (!summary) return <LoadingState label="Loading dashboard..." />;

  const total = summary.total_assets;
  const statusCount = (s) => summary.by_status.find((x) => x.status === s)?.asset_count ?? 0;
  const shareOf = (n) => (total ? n / total : 0);

  // Every category appears (0 if none), ranked largest first
  const categoryData = CATEGORIES.map((category) => ({
    category,
    asset_count: summary.by_category.find((c) => c.category === category)?.asset_count ?? 0,
  })).sort((a, b) => b.asset_count - a.asset_count);

  // Pie slices carry their own colour in `fill`
  const statusData = summary.by_status
    .filter((s) => s.asset_count > 0)
    .map((s) => ({ ...s, fill: STATUS_COLORS[s.status] }));

  return (
    <>
      {/* Welcome banner */}
      <section className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-brand-900 px-6 py-7 text-white shadow-lg sm:px-8">
        <div className="absolute -top-16 -right-10 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-slate-400">{todayLabel}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {greeting()}, {user?.username || 'admin'}
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              {formatNumber(total)} assets worth <span className="font-semibold text-white">{formatCurrency(summary.total_value)}</span>
              {' · '}repair spend {formatCurrency(summary.total_repair_cost)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/assets?action=add" className="btn bg-white text-slate-900 shadow-sm hover:bg-slate-100">
              <Icon name="plus" className="h-4 w-4" /> Add asset
            </Link>
            <Link to="/assets?action=import" className="btn bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15">
              <Icon name="upload" className="h-4 w-4" /> Import Excel
            </Link>
          </div>
        </div>
      </section>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total assets" value={total} hint={`${summary.by_category.length} categories`} icon="assets" tone={{ tile: 'bg-brand-50 text-brand-700' }} to="/assets" />
        <StatCard label="Working" value={statusCount('Working')} share={shareOf(statusCount('Working'))} icon="checkCircle" tone={{ tile: 'bg-green-50 text-green-700', bar: 'bg-[#0aac23]' }} to="/assets?status=Working" />
        <StatCard label="Under repair" value={statusCount('Under Repair')} share={shareOf(statusCount('Under Repair'))} icon="wrench" tone={{ tile: 'bg-amber-50 text-amber-700', bar: 'bg-[#fbb315]' }} to="/assets?status=Under+Repair" />
        <StatCard label="Retired" value={statusCount('Retired')} share={shareOf(statusCount('Retired'))} icon="archive" tone={{ tile: 'bg-slate-100 text-slate-600', bar: 'bg-slate-400' }} to="/assets?status=Retired" />
        <StatCard label="Warranty expiring" value={summary.warranty_expiring_30} hint="Within the next 30 days" icon="clock" tone={{ tile: 'bg-red-50 text-red-600' }} to="/reports?tab=warranty" />
      </div>

      {/* Charts */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <CardHeader title="Assets by category" subtitle="Number of devices in each category" icon="reports" />
          <div className="p-5">
            {total === 0 ? (
              <p className="py-16 text-center text-sm text-slate-500">No assets yet.</p>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 8 }}>
                    <CartesianGrid horizontal={false} stroke={CHART_GRID} />
                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: CHART_INK_MUTED, fontSize: 12 }} />
                    <YAxis type="category" dataKey="category" width={64} axisLine={{ stroke: CHART_AXIS }} tickLine={false} tick={{ fill: CHART_INK, fontSize: 13 }} />
                    <Tooltip cursor={{ fill: 'rgba(37,125,224,0.08)' }} content={<ChartTooltip total={total} />} />
                    <Bar dataKey="asset_count" name="Assets" fill={CHART_BLUE} radius={[0, 4, 4, 0]} barSize={20} isAnimationActive={false}>
                      <LabelList dataKey="asset_count" position="right" fill={CHART_INK} fontSize={12} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        <section className="card lg:col-span-2">
          <CardHeader title="Assets by status" subtitle="Share of all devices" icon="pie" />
          <div className="p-5">
            {total === 0 ? (
              <p className="py-16 text-center text-sm text-slate-500">No assets yet.</p>
            ) : (
              // Side by side only when the card is wide; otherwise the legend goes under the donut
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center lg:flex-col">
                <div className="relative h-48 w-48 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusData} dataKey="asset_count" nameKey="status" innerRadius="64%" outerRadius="96%" stroke="#ffffff" strokeWidth={2} isAnimationActive={false} />
                      <Tooltip content={<ChartTooltip total={total} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-semibold tracking-tight text-slate-900">{total}</span>
                    <span className="text-xs text-slate-500">assets</span>
                  </div>
                </div>
                {/* Legend with numbers, so colour is never the only clue */}
                <ul className="w-full max-w-xs divide-y divide-slate-100">
                  {summary.by_status.map((s) => (
                    <li key={s.status} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: STATUS_COLORS[s.status] }} />
                      <span className="flex-1 whitespace-nowrap text-slate-700">{s.status}</span>
                      <span className="font-semibold tabular-nums text-slate-900">{s.asset_count}</span>
                      <span className="w-11 shrink-0 text-right tabular-nums text-slate-500">{Math.round(shareOf(s.asset_count) * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Lists */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <CardHeader
            title="Recent repairs"
            subtitle="Open jobs first, then the latest completed"
            icon="wrench"
            actions={
              <Link to="/reports?tab=repair-costs" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">
                Repair costs <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
            }
          />
          {summary.recent_repairs.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No repairs recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {summary.recent_repairs.map((r) => (
                <li key={r.log_id}>
                  <Link to={`/assets/${r.asset_id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{r.issue}</p>
                      <p className="truncate text-xs text-slate-500">
                        <span className="font-medium text-brand-700">{r.asset_tag}</span> · {r.brand_model} · {r.technician || 'No technician'}
                      </p>
                    </div>
                    <div className="hidden shrink-0 sm:block">
                      {r.repair_date ? <span className="text-xs text-slate-500">{formatDate(r.repair_date)}</span> : <OpenBadge />}
                    </div>
                    <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums text-slate-900">{formatCurrency(r.cost)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card lg:col-span-2">
          <CardHeader
            title="Warranty expiring soon"
            subtitle="Next 30 days"
            icon="shield"
            actions={
              <Link to="/reports?tab=warranty" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">
                All <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
            }
          />
          {warranty.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No warranties expire in the next 30 days.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {warranty.slice(0, 6).map((a) => (
                <li key={a.asset_id}>
                  <Link to={`/assets/${a.asset_id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50">
                    <CategoryIcon category={a.category} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">{a.asset_tag}</p>
                      <p className="truncate text-xs text-slate-500">{a.brand_model}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                        a.days_left <= 10 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {a.days_left} day{a.days_left === 1 ? '' : 's'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
