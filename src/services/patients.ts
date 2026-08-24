import { Database } from '../db/database';
import { Customer, ID, Sale, SaleReturn } from '../domain/types';
import { docNo } from '../utils/id';
import { contains } from '../utils/search';
import { round2 } from '../utils/format';

/**
 * Patients (customers).
 *
 * Phone number is the practical primary key at a counter — a returning
 * customer says their number, not their patient id — so lookup is phone-first
 * with the printed PT-xxxxxx id kept for the bill and for future integrations.
 */

export const normalisePhone = (raw: string): string => raw.replace(/[^0-9]/g, '').slice(-10);

export const isValidPhone = (raw: string): boolean => normalisePhone(raw).length === 10;

export function findByPhone(db: Database, phone: string): Customer | undefined {
  const p = normalisePhone(phone);
  if (p.length < 10) return undefined;
  return db.customers.first((c) => normalisePhone(c.phone) === p);
}

export function findByPatientId(db: Database, patientId: string): Customer | undefined {
  const key = patientId.trim().toLowerCase();
  return db.customers.first((c) => c.patientId.toLowerCase() === key);
}

export function searchCustomers(db: Database, query: string, limit = 25): Customer[] {
  if (!query.trim()) {
    return [...db.customers.all()]
      .sort((a, b) => (b.lastVisitAt ?? b.createdAt).localeCompare(a.lastVisitAt ?? a.createdAt))
      .slice(0, limit);
  }
  return db.customers
    .find((c) => contains(query, c.name, c.phone, c.patientId, c.altPhone, c.email))
    .slice(0, limit);
}

export interface CustomerInput {
  name: string;
  phone: string;
  age?: number;
  gender?: Customer['gender'];
  email?: string;
  address?: string;
  allergies?: string;
  chronicConditions?: string;
  bloodGroup?: string;
  doctorName?: string;
  notes?: string;
}

/** Create if new, update in place if the phone already exists. */
export function upsertCustomer(
  db: Database,
  input: CustomerInput,
  existingId?: ID,
): { ok: true; customer: Customer; created: boolean } | { ok: false; message: string } {
  if (!input.name.trim()) return { ok: false, message: 'Patient name is required' };
  if (!isValidPhone(input.phone)) return { ok: false, message: 'Enter a valid 10-digit mobile number' };

  const phone = normalisePhone(input.phone);
  const clash = db.customers.first((c) => normalisePhone(c.phone) === phone && c.id !== existingId);
  if (clash && !existingId) {
    const updated = db.customers.update(clash.id, { ...stripEmpty(input), phone })!;
    return { ok: true, customer: updated, created: false };
  }
  if (clash) return { ok: false, message: `${clash.name} already uses this number (${clash.patientId})` };

  if (existingId) {
    const updated = db.customers.update(existingId, { ...stripEmpty(input), phone });
    if (!updated) return { ok: false, message: 'Patient not found' };
    return { ok: true, customer: updated, created: false };
  }

  const { prefix, value } = db.nextNumber('patient');
  const customer = db.customers.insert({
    ...stripEmpty(input),
    phone,
    patientId: docNo(prefix, value),
    creditBalance: 0,
    loyaltyPoints: 0,
  });
  return { ok: true, customer, created: true };
}

const stripEmpty = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined)) as T;

/* ── History ─────────────────────────────────────────────────────── */

export interface PurchaseHistoryItem {
  productId: ID;
  name: string;
  totalQty: number;
  timesBought: number;
  lastBoughtAt: string;
  lastQty: number;
}

export interface CustomerHistory {
  sales: Sale[];
  returns: SaleReturn[];
  totalSpend: number;
  billCount: number;
  avgBill: number;
  items: PurchaseHistoryItem[];
  firstVisitAt?: string;
  lastVisitAt?: string;
  outstanding: number;
}

export function customerHistory(db: Database, customerId: ID): CustomerHistory {
  const sales = db.sales
    .find((s) => s.customerId === customerId && s.status !== 'cancelled' && s.status !== 'held')
    .sort((a, b) => b.date.localeCompare(a.date));
  const returns = db.returns
    .find((r) => r.customerId === customerId)
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalSpend = round2(sales.reduce((s, x) => s + x.total, 0));
  const map = new Map<ID, PurchaseHistoryItem>();

  for (const sale of sales) {
    for (const line of sale.lines) {
      const net = line.qty - line.returnedQty;
      if (net <= 0) continue;
      const prev = map.get(line.productId);
      if (prev) {
        prev.totalQty += net;
        prev.timesBought += 1;
        if (sale.date > prev.lastBoughtAt) {
          prev.lastBoughtAt = sale.date;
          prev.lastQty = net;
        }
      } else {
        map.set(line.productId, {
          productId: line.productId,
          name: line.name,
          totalQty: net,
          timesBought: 1,
          lastBoughtAt: sale.date,
          lastQty: net,
        });
      }
    }
  }

  const customer = db.customers.byId(customerId);

  return {
    sales,
    returns,
    totalSpend,
    billCount: sales.length,
    avgBill: sales.length ? round2(totalSpend / sales.length) : 0,
    items: [...map.values()].sort((a, b) => b.timesBought - a.timesBought || b.totalQty - a.totalQty),
    firstVisitAt: sales.at(-1)?.date,
    lastVisitAt: sales[0]?.date,
    outstanding: round2(customer?.creditBalance ?? 0),
  };
}

/**
 * Chronic-medicine refill reminder: if someone buys the same strip roughly
 * every N days, flag when they're overdue. Useful for a follow-up call.
 */
export function refillDue(db: Database, customerId: ID, graceDays = 5): PurchaseHistoryItem[] {
  const { items } = customerHistory(db, customerId);
  return items.filter((item) => {
    if (item.timesBought < 2) return false;
    const daysSince = Math.floor((Date.now() - new Date(item.lastBoughtAt).getTime()) / 86_400_000);
    // assume one unit per day for tablets — the common OPD pattern
    return daysSince > item.lastQty + graceDays && daysSince < 180;
  });
}
