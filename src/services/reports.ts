import { Database } from '../db/database';
import { PaymentMethod, Sale } from '../domain/types';
import { dayKey } from '../utils/dates';
import { round2 } from '../utils/format';

/** Reporting queries. All of them take an explicit date range. */

export const inRange = (iso: string, from: Date, to: Date): boolean => {
  const t = new Date(iso).getTime();
  return t >= from.getTime() && t <= to.getTime();
};

export function salesInRange(db: Database, from: Date, to: Date): Sale[] {
  return db.sales
    .find((s) => s.status !== 'held' && s.status !== 'cancelled' && inRange(s.date, from, to))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface SalesSummary {
  revenue: number;
  billCount: number;
  itemCount: number;
  unitCount: number;
  avgBill: number;
  discountGiven: number;
  taxCollected: number;
  costOfGoods: number;
  grossProfit: number;
  marginPct: number;
  refunds: number;
  netRevenue: number;
  dueOutstanding: number;
}

export function salesSummary(db: Database, from: Date, to: Date): SalesSummary {
  const sales = salesInRange(db, from, to);

  let revenue = 0;
  let itemCount = 0;
  let unitCount = 0;
  let discountGiven = 0;
  let taxCollected = 0;
  let costOfGoods = 0;
  let dueOutstanding = 0;

  for (const sale of sales) {
    revenue += sale.total;
    discountGiven += sale.lineDiscountTotal + sale.billDiscountAmount;
    taxCollected += sale.taxTotal;
    dueOutstanding += sale.dueAmount;
    itemCount += sale.lines.length;
    for (const line of sale.lines) {
      const net = line.qty - line.returnedQty;
      unitCount += net;
      const batch = db.batches.byId(line.batchId);
      costOfGoods += (batch?.purchasePrice ?? line.rate * 0.75) * net;
    }
  }

  const refunds = db.returns
    .find((r) => inRange(r.date, from, to))
    .reduce((s, r) => s + r.refundTotal, 0);

  const netRevenue = round2(revenue - refunds);
  const grossProfit = round2(netRevenue - costOfGoods);

  return {
    revenue: round2(revenue),
    billCount: sales.length,
    itemCount,
    unitCount,
    avgBill: sales.length ? round2(revenue / sales.length) : 0,
    discountGiven: round2(discountGiven),
    taxCollected: round2(taxCollected),
    costOfGoods: round2(costOfGoods),
    grossProfit,
    marginPct: netRevenue > 0 ? round2((grossProfit / netRevenue) * 100) : 0,
    refunds: round2(refunds),
    netRevenue,
    dueOutstanding: round2(dueOutstanding),
  };
}

export function paymentBreakdown(db: Database, from: Date, to: Date): { method: PaymentMethod; amount: number; count: number }[] {
  const map = new Map<PaymentMethod, { amount: number; count: number }>();
  for (const sale of salesInRange(db, from, to)) {
    for (const p of sale.payments) {
      const cur = map.get(p.method) ?? { amount: 0, count: 0 };
      map.set(p.method, { amount: cur.amount + p.amount, count: cur.count + 1 });
    }
  }
  return [...map.entries()]
    .map(([method, v]) => ({ method, amount: round2(v.amount), count: v.count }))
    .sort((a, b) => b.amount - a.amount);
}

export interface ProductPerformance {
  productId: string;
  name: string;
  units: number;
  revenue: number;
  profit: number;
}

export function topProducts(db: Database, from: Date, to: Date, limit = 10): ProductPerformance[] {
  const map = new Map<string, ProductPerformance>();
  for (const sale of salesInRange(db, from, to)) {
    for (const line of sale.lines) {
      const net = line.qty - line.returnedQty;
      if (net <= 0) continue;
      const batch = db.batches.byId(line.batchId);
      const cost = (batch?.purchasePrice ?? line.rate * 0.75) * net;
      const revenue = (line.lineTotal / Math.max(1, line.qty)) * net;
      const cur = map.get(line.productId) ?? {
        productId: line.productId,
        name: line.name,
        units: 0,
        revenue: 0,
        profit: 0,
      };
      cur.units += net;
      cur.revenue += revenue;
      cur.profit += revenue - cost;
      map.set(line.productId, cur);
    }
  }
  return [...map.values()]
    .map((p) => ({ ...p, revenue: round2(p.revenue), profit: round2(p.profit) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

/** Revenue per day — feeds the dashboard sparkline. */
export function dailySeries(db: Database, from: Date, to: Date): { day: string; revenue: number; bills: number }[] {
  const map = new Map<string, { revenue: number; bills: number }>();
  for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
    map.set(dayKey(d), { revenue: 0, bills: 0 });
  }
  for (const sale of salesInRange(db, from, to)) {
    const k = dayKey(sale.date);
    const cur = map.get(k) ?? { revenue: 0, bills: 0 };
    map.set(k, { revenue: cur.revenue + sale.total, bills: cur.bills + 1 });
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, v]) => ({ day, revenue: round2(v.revenue), bills: v.bills }));
}

export interface DayClose {
  /** what was billed, however it was paid */
  billed: number;
  billCount: number;
  collected: { method: PaymentMethod; amount: number; count: number }[];
  cashIn: number;
  /** refunds handed back in cash — money that left the drawer */
  cashOut: number;
  refundTotal: number;
  /** sold on khata today: billed but not collected */
  creditGiven: number;
  expectedCash: number;
}

/**
 * The shutter-down count.
 *
 * Every store does this: add up what went through the till, subtract what was
 * refunded in cash, add the float you started with, and see whether the notes in
 * the drawer agree. Only *cash* moves the drawer — UPI, card and khata are
 * reported separately so a mismatch points at the right place.
 */
export function dayClose(db: Database, from: Date, to: Date, openingFloat = 0): DayClose {
  const sales = salesInRange(db, from, to);
  const collected = paymentBreakdown(db, from, to);

  const cashIn = round2(collected.filter((c) => c.method === 'cash').reduce((s, c) => s + c.amount, 0));
  const creditGiven = round2(
    collected.filter((c) => c.method === 'credit').reduce((s, c) => s + c.amount, 0) +
      sales.reduce((s, sale) => s + (sale.dueAmount || 0), 0),
  );

  const returns = db.returns.find((r) => inRange(r.date, from, to));
  const refundTotal = round2(returns.reduce((s, r) => s + r.refundTotal, 0));
  // an exchange swaps goods rather than opening the drawer
  const cashOut = round2(
    returns
      .filter((r) => r.kind !== 'exchange' && (r.refundMethod ?? 'cash') === 'cash')
      .reduce((s, r) => s + r.refundTotal, 0),
  );

  return {
    billed: round2(sales.reduce((s, sale) => s + sale.total, 0)),
    billCount: sales.length,
    collected,
    cashIn,
    cashOut,
    refundTotal,
    creditGiven,
    expectedCash: round2(openingFloat + cashIn - cashOut),
  };
}

export interface GstRow {
  rate: number;
  taxable: number;
  cgst: number;
  sgst: number;
  total: number;
}

export function gstSummary(db: Database, from: Date, to: Date): GstRow[] {
  const map = new Map<number, { taxable: number; tax: number }>();
  for (const sale of salesInRange(db, from, to)) {
    for (const line of sale.lines) {
      const cur = map.get(line.gstRate) ?? { taxable: 0, tax: 0 };
      map.set(line.gstRate, { taxable: cur.taxable + line.taxableValue, tax: cur.tax + line.taxAmount });
    }
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rate, v]) => ({
      rate,
      taxable: round2(v.taxable),
      cgst: round2(v.tax / 2),
      sgst: round2(v.tax / 2),
      total: round2(v.tax),
    }));
}

/** Who is selling how much — for stores with more than one person on the till. */
export function staffPerformance(db: Database, from: Date, to: Date) {
  const map = new Map<string, { name: string; bills: number; revenue: number }>();
  for (const sale of salesInRange(db, from, to)) {
    const cur = map.get(sale.userId) ?? { name: sale.userName, bills: 0, revenue: 0 };
    cur.bills += 1;
    cur.revenue += sale.total;
    map.set(sale.userId, cur);
  }
  return [...map.values()].map((v) => ({ ...v, revenue: round2(v.revenue) })).sort((a, b) => b.revenue - a.revenue);
}

/** Customers who owe money (khata) — chase list. */
export function creditOutstanding(db: Database) {
  return db.customers
    .find((c) => c.creditBalance > 0.5)
    .map((c) => ({ customer: c, amount: round2(c.creditBalance) }))
    .sort((a, b) => b.amount - a.amount);
}

export interface WeakProduct extends ProductPerformance {
  marginPct: number;
}

/** Lines that moved but barely made money — restock / rate review list. */
export function weakMarginProducts(db: Database, from: Date, to: Date, limit = 6, belowPct = 15): WeakProduct[] {
  return topProducts(db, from, to, 80)
    .map((p) => ({ ...p, marginPct: p.revenue > 0 ? round2((p.profit / p.revenue) * 100) : 0 }))
    .filter((p) => p.units > 0 && p.marginPct < belowPct)
    .sort((a, b) => a.marginPct - b.marginPct)
    .slice(0, limit);
}
