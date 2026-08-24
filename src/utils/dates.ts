import { YearMonth } from '../domain/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const nowISO = (): string => new Date().toISOString();

/**
 * The date on the wall clock behind the counter, not in UTC.
 *
 * Going through toISOString would put every sale made before 5:30 am IST on the
 * previous day — the day's takings would be split across two bars of the chart,
 * and a receipt entered at 1 am would carry yesterday's date while the screen
 * printed today's.
 */
export const dayKey = (d: Date | string = new Date()): string => {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export const monthKey = (d: Date | string = new Date()): string => dayKey(d).slice(0, 7);

export const fmtDate = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const fmtDateTime = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${fmtDate(iso)}, ${((h + 11) % 12) + 1}:${m} ${ampm}`;
};

export const fmtTime = (iso?: string): string => (iso ? fmtDateTime(iso).split(', ')[1] : '—');

/* ── Expiry (stored as YYYY-MM, printed as MM/YY) ─────────────────── */

export const isValidYearMonth = (ym: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(ym);

export const fmtExpiry = (ym?: YearMonth): string => {
  if (!ym || !isValidYearMonth(ym)) return '—';
  const [y, m] = ym.split('-');
  return `${m}/${y.slice(2)}`;
};

/** A drug is usable through the *last day* of its printed expiry month. */
export const expiryEndDate = (ym: YearMonth): Date => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0, 23, 59, 59);
};

export const daysUntilExpiry = (ym: YearMonth): number => {
  if (!isValidYearMonth(ym)) return Number.POSITIVE_INFINITY;
  return Math.ceil((expiryEndDate(ym).getTime() - Date.now()) / 86_400_000);
};

export type ExpiryStatus = 'expired' | 'critical' | 'warning' | 'ok';

export const expiryStatus = (
  ym: YearMonth,
  criticalDays = 30,
  warnDays = 90,
): ExpiryStatus => {
  const d = daysUntilExpiry(ym);
  if (d < 0) return 'expired';
  if (d <= criticalDays) return 'critical';
  if (d <= warnDays) return 'warning';
  return 'ok';
};

/**
 * Types the slash for you: '0', '04', '042' → '0', '04', '04/2'.
 *
 * The separator only appears once there is a digit to put after it, so
 * backspacing out of '04/2' doesn't fight a slash that keeps reappearing.
 */
export const maskExpiryInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

/** Accepts '04/27', '0427', '04-2027', '2027-04' → '2027-04'. */
export const normaliseExpiryInput = (raw: string): string => {
  const digits = raw.replace(/[^0-9]/g, '');
  if (/^\d{4}-\d{2}$/.test(raw)) return raw;
  if (digits.length === 4) {
    const mm = digits.slice(0, 2);
    const yy = digits.slice(2);
    return `20${yy}-${mm}`;
  }
  if (digits.length === 6) {
    // MMYYYY or YYYYMM
    if (Number(digits.slice(0, 2)) <= 12) return `${digits.slice(2)}-${digits.slice(0, 2)}`;
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return raw;
};

export const addDays = (d: Date, n: number): Date => new Date(d.getTime() + n * 86_400_000);

export const startOfDay = (d: Date = new Date()): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const isSameDay = (a: string, b: Date = new Date()): boolean => dayKey(a) === dayKey(b);

export const relativeDays = (iso: string): string => {
  // Calendar days, not elapsed 24-hour blocks: a bill from 6 pm yesterday is
  // "Yesterday" at 4 pm today, even though only 22 hours have passed.
  const diff = Math.round((startOfDay().getTime() - startOfDay(new Date(iso)).getTime()) / 86_400_000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 30) return `${diff} days ago`;
  if (diff < 365) return `${Math.floor(diff / 30)} mo ago`;
  return `${Math.floor(diff / 365)} yr ago`;
};

/** Date range presets used by the reports screen. */
export const rangeFor = (preset: 'today' | 'week' | 'month' | 'year' | 'all'): { from: Date; to: Date } => {
  const to = new Date();
  const from = startOfDay();
  switch (preset) {
    case 'week':
      from.setDate(from.getDate() - 6);
      break;
    case 'month':
      from.setDate(1);
      break;
    case 'year':
      from.setMonth(0, 1);
      break;
    case 'all':
      from.setFullYear(2000, 0, 1);
      break;
  }
  return { from, to };
};

/** Equal-length window immediately before `from`…`to` — used for report deltas. */
export const previousRange = (from: Date, to: Date): { from: Date; to: Date } => {
  const span = Math.max(0, to.getTime() - from.getTime());
  const prevTo = new Date(from.getTime() - 1);
  return { from: new Date(prevTo.getTime() - span), to: prevTo };
};
