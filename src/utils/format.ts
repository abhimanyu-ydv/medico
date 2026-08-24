/** Formatting helpers — single source of truth for money, dates and labels. */

export const money = (n: number, symbol = '₹'): string => {
  const v = Number.isFinite(n) ? n : 0;
  const neg = v < 0;
  const s = Math.abs(v)
    .toFixed(2)
    // Indian digit grouping: 12,34,567.89
    .replace(/(\d)(?=(\d\d)+\d\.)/g, '$1,');
  return `${neg ? '-' : ''}${symbol}${s}`;
};

export const num = (n: number, dp = 0): string =>
  (Number.isFinite(n) ? n : 0).toFixed(dp).replace(/(\d)(?=(\d\d)+\d(\.|$))/g, '$1,');

/** Round to 2 dp without floating point drift (₹0.1 + ₹0.2 problems). */
/**
 * Units as a chemist counts them: "2 strips + 3" rather than "33".
 *
 * Stock is held in single tablets so a loose sale is exact, but nobody at the
 * counter thinks in 33s — they think in strips plus the loose ones on top.
 */
export const stripsOf = (units: number, perStrip: number): string => {
  if (perStrip <= 1) return `${units} unit(s)`;
  const strips = Math.floor(units / perStrip);
  const loose = units % perStrip;
  if (!strips) return `${loose} loose`;
  return `${strips} strip${strips > 1 ? 's' : ''}${loose ? ` + ${loose}` : ''} · ${perStrip}/strip`;
};

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export const pct = (n: number): string => `${round2(n)}%`;

export const toNumber = (v: string | number, fallback = 0): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isNaN(n) ? fallback : n;
};

export const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

export const titleCase = (s: string): string =>
  s.replace(/\w\S*/g, (t) => t[0].toUpperCase() + t.slice(1).toLowerCase());

/** '10 tablets · 500 mg · Tablet' style subtitle used across search results. */
export const productSubtitle = (p: {
  strength?: string;
  packSize?: string;
  form?: string;
  manufacturer?: string;
}): string =>
  [p.strength, p.packSize, p.form ? titleCase(p.form) : undefined, p.manufacturer]
    .filter(Boolean)
    .join(' · ');

export const maskPhone = (phone: string): string =>
  phone.length >= 10 ? `${phone.slice(0, 2)}xxxxx${phone.slice(-3)}` : phone;

export const padCounter = (n: number, width = 5): string => String(n).padStart(width, '0');
