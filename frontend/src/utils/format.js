/** Formatting helpers used across pages. */

const currencyFormatter = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('en-PK');

/** 185000 -> "Rs 185,000" ; null -> "—" */
export function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';
  return currencyFormatter.format(Number(value));
}

export function formatNumber(value) {
  if (value === null || value === undefined) return '—';
  return numberFormatter.format(Number(value));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "2024-03-15" -> "15 Mar 2024".
 * We split the string ourselves instead of using new Date(), because
 * new Date('2024-03-15') is UTC and can show the previous day in some timezones.
 */
export function formatDate(value) {
  if (!value) return '—';
  const [y, m, d] = String(value).slice(0, 10).split('-');
  if (!y || !m || !d) return value;
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

/** Today's date as "YYYY-MM-DD" in the user's local time. */
export function todayISO() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whole days from today until "YYYY-MM-DD" (negative if in the past). */
export function daysUntil(value) {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const [ty, tm, td] = todayISO().split('-').map(Number);
  return Math.round((target - Date.UTC(ty, tm - 1, td)) / 86400000);
}
