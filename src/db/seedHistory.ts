import { Database } from './database';
import { Batch, Customer, Payment, PaymentMethod, Product, SaleLine } from '../domain/types';
import { computeBill, computeLine } from '../services/pricing';
import { round2 } from '../utils/format';
import { docNo } from '../utils/id';
import { isSellable } from '../services/stock';

/**
 * Generates ~90 days of believable trading history on first run.
 *
 * Why this exists: a pharmacy app with an empty dashboard tells you nothing
 * about whether it works. With history in place, the charts, reports, patient
 * records, top sellers and khata list all show real behaviour the moment you
 * sign in — and you can judge the app instead of imagining it.
 *
 * Everything is driven by a seeded PRNG so the demo is identical every time.
 */

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// kept separate so a patient's recorded gender matches their name
const MALE_FIRST = [
  'Aarav', 'Vivaan', 'Rohan', 'Arjun', 'Ishaan', 'Rajesh', 'Amit', 'Vikram',
  'Sanjay', 'Manish', 'Farhan', 'Nikhil', 'Suresh', 'Karan', 'Deepak',
];
const FEMALE_FIRST = [
  'Ananya', 'Diya', 'Kavya', 'Meera', 'Priya', 'Sunita', 'Neha', 'Pooja',
  'Anjali', 'Shreya', 'Zoya', 'Divya', 'Lakshmi', 'Ritu', 'Swati',
];
const LAST = [
  'Sharma', 'Patel', 'Iyer', 'Reddy', 'Kulkarni', 'Nair', 'Desai', 'Joshi', 'Mehta', 'Gupta',
  'Singh', 'Rao', 'Bhat', 'Chauhan', 'Pillai',
];
const DOCTORS = ['Dr. Kulkarni', 'Dr. Menon', 'Dr. Shaikh', 'Dr. Ranganathan', 'Dr. Bose', 'Dr. Fernandes'];
const ALLERGIES = ['Penicillin', 'Sulpha drugs', 'Aspirin', 'Ibuprofen'];
const CHRONIC = ['Type 2 Diabetes', 'Hypertension', 'Hypothyroidism', 'Asthma', 'High cholesterol'];

const pick = <T,>(rnd: () => number, arr: T[]): T => arr[Math.floor(rnd() * arr.length)];

export function seedHistory(db: Database, days = 90): void {
  const rnd = mulberry32(20260815);
  const products = db.products.all().filter((p) => p.active);
  if (!products.length) return;

  /* ── patients ─────────────────────────────────────────────────── */

  const customers: Customer[] = [];
  let patientCounter = 0;

  for (let i = 0; i < 34; i++) {
    const isMale = rnd() < 0.48;
    const name = `${pick(rnd, isMale ? MALE_FIRST : FEMALE_FIRST)} ${pick(rnd, LAST)}`;
    const chronic = rnd() < 0.35 ? pick(rnd, CHRONIC) : undefined;
    customers.push(
      db.customers.insert({
        patientId: docNo(db.settings.patientPrefix, ++patientCounter),
        name,
        phone: `9${Math.floor(100000000 + rnd() * 899999999)}`.slice(0, 10),
        age: 18 + Math.floor(rnd() * 62),
        gender: isMale ? 'male' : 'female',
        allergies: rnd() < 0.18 ? pick(rnd, ALLERGIES) : undefined,
        chronicConditions: chronic,
        bloodGroup: rnd() < 0.5 ? pick(rnd, ['A+', 'B+', 'O+', 'AB+', 'O-']) : undefined,
        doctorName: rnd() < 0.5 ? pick(rnd, DOCTORS) : undefined,
        creditBalance: 0,
        loyaltyPoints: 0,
        // registered somewhere in the past, so "new this month" is a real number
        createdAt: new Date(Date.now() - Math.floor(rnd() * days * 1.4) * 86_400_000).toISOString(),
      }),
    );
  }

  /* ── weighting: fast movers should actually move fast ─────────── */

  const weighted: Product[] = [];
  products.forEach((p, idx) => {
    // earlier catalogue entries are the everyday painkillers/antibiotics
    let weight = idx < 30 ? 5 : idx < 60 ? 3 : 2;
    if (p.category === 'personal-care' || p.category === 'general') weight += 1;
    if (p.category === 'device') weight = 1;
    for (let w = 0; w < weight; w++) weighted.push(p);
  });

  /**
   * A deliberate handful of products are held back from the weekly delivery so
   * the low-stock alert list has genuine content instead of being empty.
   */
  const runningLow = new Set(products.filter((_, i) => i % 13 === 3).map((p) => p.id));

  const staff = db.users.all();
  const cashierFor = () => (rnd() < 0.62 ? staff[0] : staff[1] ?? staff[0]);

  const batchFor = (productId: string): Batch | undefined =>
    db.batches
      .find((b) => b.productId === productId && isSellable(b) && b.qty > 0)
      .sort((a, b) => a.expiry.localeCompare(b.expiry))[0];

  /* ── bills, day by day ────────────────────────────────────────── */

  let invoiceCounter = 0;
  const createdSales: { id: string; date: string }[] = [];

  for (let d = days; d >= 0; d--) {
    const day = new Date();
    day.setDate(day.getDate() - d);
    const weekday = day.getDay();

    // Weekly distributor delivery. Without this the shop simply runs dry part
    // way through the simulation and the last weeks show almost no sales —
    // which is what a real shop avoids by reordering every week.
    if (d % 7 === 0) replenish(db, rnd, day, products, runningLow);

    // Sundays are quiet, Mondays and month-start are busy
    const base = weekday === 0 ? 5 : weekday === 1 ? 13 : 10;
    const monthStartBoost = day.getDate() <= 3 ? 4 : 0;
    // gentle upward trend so the chart shows a growing business
    const growth = 1 + ((days - d) / days) * 0.35;
    const billCount = Math.max(1, Math.round((base + monthStartBoost + rnd() * 5) * growth * 0.55));

    for (let b = 0; b < billCount; b++) {
      const hour = 9 + Math.floor(rnd() * 12);
      const date = new Date(day);
      date.setHours(hour, Math.floor(rnd() * 60), Math.floor(rnd() * 60), 0);
      if (date.getTime() > Date.now()) continue;

      const lineCount = 1 + Math.floor(rnd() * (rnd() < 0.35 ? 4 : 2));
      const lines: SaleLine[] = [];
      const used = new Set<string>();

      for (let l = 0; l < lineCount; l++) {
        const product = pick(rnd, weighted);
        if (used.has(product.id)) continue;
        const batch = batchFor(product.id);
        if (!batch) continue;

        const wantsPack = product.unitsPerPack > 1 && rnd() < 0.75;
        const qty = Math.min(
          batch.qty,
          wantsPack ? product.unitsPerPack * (rnd() < 0.8 ? 1 : 2) : 1 + Math.floor(rnd() * 2),
        );
        if (qty <= 0) continue;
        used.add(product.id);

        const discountPct = rnd() < 0.72 ? 0 : rnd() < 0.75 ? 5 : 10;
        const rate = batch.sellingPrice || batch.mrp;
        const t = computeLine(
          { qty, rate, mrp: batch.mrp, discountPct, gstRate: product.gstRate },
          db.settings.pricesIncludeTax,
        );

        lines.push({
          productId: product.id,
          name: product.name,
          form: product.form,
          strength: product.strength,
          packSize: product.packSize,
          batchId: batch.id,
          batchNo: batch.batchNo,
          expiry: batch.expiry,
          hsn: product.hsn,
          qty,
          mrp: batch.mrp,
          rate,
          discountPct,
          gstRate: product.gstRate,
          taxableValue: t.taxableValue,
          taxAmount: t.taxAmount,
          lineTotal: t.lineTotal,
          returnedQty: 0,
        });
      }

      if (!lines.length) continue;

      const billDiscountValue = rnd() < 0.12 ? 5 : 0;
      const totals = computeBill(lines, {
        billDiscountType: 'percent',
        billDiscountValue,
        settings: db.settings,
      });

      const customer = rnd() < 0.66 ? pick(rnd, customers) : null;
      const user = cashierFor();

      // payment mix reflects a real Indian counter today
      const roll = rnd();
      let payments: Payment[];
      let dueAmount = 0;
      if (roll < 0.06 && customer) {
        payments = [];
        dueAmount = totals.total;
      } else if (roll < 0.5) {
        payments = [{ method: 'cash', amount: totals.total }];
      } else if (roll < 0.86) {
        payments = [{ method: 'upi', amount: totals.total, ref: `UPI${Math.floor(rnd() * 1e9)}` }];
      } else if (roll < 0.95) {
        payments = [{ method: 'card', amount: totals.total, ref: `${Math.floor(1000 + rnd() * 8999)}` }];
      } else {
        const cash = round2(totals.total * 0.5);
        payments = [
          { method: 'cash', amount: cash },
          { method: 'upi', amount: round2(totals.total - cash), ref: `UPI${Math.floor(rnd() * 1e9)}` },
        ];
      }

      const needsRx = lines.some((l) => {
        const p = db.products.byId(l.productId);
        return p?.prescriptionRequired;
      });

      const sale = db.sales.insert({
        invoiceNo: docNo(db.settings.invoicePrefix, ++invoiceCounter),
        date: date.toISOString(),
        createdAt: date.toISOString(),
        customerId: customer?.id,
        patientId: customer?.patientId,
        customerName: customer?.name,
        customerPhone: customer?.phone,
        doctorName: needsRx ? (customer?.doctorName ?? pick(rnd, DOCTORS)) : undefined,
        lines,
        subtotal: totals.subtotal,
        lineDiscountTotal: totals.lineDiscountTotal,
        billDiscountType: 'percent',
        billDiscountValue,
        billDiscountAmount: totals.billDiscountAmount,
        taxableTotal: totals.taxableTotal,
        taxTotal: totals.taxTotal,
        cgst: totals.cgst,
        sgst: totals.sgst,
        roundOff: totals.roundOff,
        total: totals.total,
        paidTotal: round2(totals.total - dueAmount),
        dueAmount,
        payments,
        status: 'completed',
        userId: user.id,
        userName: user.fullName,
      });

      createdSales.push({ id: sale.id, date: sale.date });

      // deduct stock and log the movement, exactly as a real sale would
      for (const line of lines) {
        const batch = db.batches.byId(line.batchId);
        if (batch) db.batches.update(batch.id, { qty: Math.max(0, batch.qty - line.qty) });
        db.movements.insert({
          productId: line.productId,
          batchId: line.batchId,
          delta: -line.qty,
          reason: 'sale',
          refId: sale.id,
          userId: user.id,
          createdAt: sale.date,
        });
      }

      if (customer) {
        db.customers.mutate(customer.id, (c) => ({
          lastVisitAt: sale.date,
          loyaltyPoints: c.loyaltyPoints + Math.floor(totals.total / 100) * db.settings.loyaltyPointsPerHundred,
          creditBalance: round2(c.creditBalance + dueAmount),
        }));
      }
    }
  }

  /* ── a handful of returns, so the returns screen isn't hypothetical ── */

  let returnCounter = 0;
  const returnable = createdSales.slice(-140);
  for (const ref of returnable) {
    if (rnd() > 0.045) continue;
    const sale = db.sales.byId(ref.id);
    if (!sale || !sale.lines.length) continue;

    const idx = Math.floor(rnd() * sale.lines.length);
    const line = sale.lines[idx];
    const qty = Math.max(1, Math.floor(line.qty / 2));
    const perUnit = line.lineTotal / line.qty;
    const refund = round2(perUnit * qty);
    const restock = rnd() < 0.7;
    const when = new Date(new Date(sale.date).getTime() + (1 + rnd() * 4) * 86_400_000);
    if (when.getTime() > Date.now()) continue;

    const reason = pick(rnd, [
      'Doctor changed prescription',
      'Bought excess quantity',
      'Side effect / reaction',
      'Damaged or torn strip',
    ]);

    db.returns.insert({
      returnNo: docNo(db.settings.returnPrefix, ++returnCounter),
      saleId: sale.id,
      invoiceNo: sale.invoiceNo,
      date: when.toISOString(),
      createdAt: when.toISOString(),
      customerId: sale.customerId,
      lines: [
        {
          saleLineIndex: idx,
          productId: line.productId,
          name: line.name,
          batchId: line.batchId,
          batchNo: line.batchNo,
          qty,
          rate: line.rate,
          gstRate: line.gstRate,
          refundAmount: refund,
          restock,
        },
      ],
      refundTotal: refund,
      kind: 'refund',
      refundMethod: 'cash',
      balancePayable: 0,
      reason,
      userId: sale.userId,
      userName: sale.userName,
    });

    const updated = sale.lines.map((l, i) => (i === idx ? { ...l, returnedQty: l.returnedQty + qty } : l));
    db.sales.update(sale.id, {
      lines: updated,
      status: updated.every((l) => l.returnedQty >= l.qty) ? 'returned' : 'partially-returned',
    });

    if (restock) {
      const batch = db.batches.byId(line.batchId);
      if (batch) db.batches.update(batch.id, { qty: batch.qty + qty });
    }
  }

  /* ── one bill parked on hold, ready to resume ─────────────────── */

  const holdProduct = products[2];
  const holdBatch = holdProduct ? batchFor(holdProduct.id) : undefined;
  if (holdProduct && holdBatch) {
    const t = computeLine(
      { qty: 1, rate: holdBatch.sellingPrice || holdBatch.mrp, mrp: holdBatch.mrp, discountPct: 0, gstRate: holdProduct.gstRate },
      db.settings.pricesIncludeTax,
    );
    db.sales.insert({
      invoiceNo: docNo(db.settings.invoicePrefix, ++invoiceCounter),
      date: new Date().toISOString(),
      customerName: 'Waiting for prescription',
      lines: [
        {
          productId: holdProduct.id,
          name: holdProduct.name,
          form: holdProduct.form,
          strength: holdProduct.strength,
          packSize: holdProduct.packSize,
          batchId: holdBatch.id,
          batchNo: holdBatch.batchNo,
          expiry: holdBatch.expiry,
          hsn: holdProduct.hsn,
          qty: 1,
          mrp: holdBatch.mrp,
          rate: holdBatch.sellingPrice || holdBatch.mrp,
          discountPct: 0,
          gstRate: holdProduct.gstRate,
          taxableValue: t.taxableValue,
          taxAmount: t.taxAmount,
          lineTotal: t.lineTotal,
          returnedQty: 0,
        },
      ],
      subtotal: holdBatch.mrp,
      lineDiscountTotal: 0,
      billDiscountType: 'percent',
      billDiscountValue: 0,
      billDiscountAmount: 0,
      taxableTotal: t.taxableValue,
      taxTotal: t.taxAmount,
      cgst: round2(t.taxAmount / 2),
      sgst: round2(t.taxAmount / 2),
      roundOff: 0,
      total: t.lineTotal,
      paidTotal: 0,
      dueAmount: t.lineTotal,
      payments: [],
      status: 'held',
      userId: staff[0].id,
      userName: staff[0].fullName,
    });
  }

  /* ── keep counters in sync, then normalise stock levels ───────── */

  void db.saveSettings({
    invoiceCounter,
    returnCounter,
    patientCounter,
  });

  topUpStock(db, rnd, runningLow);
}

/**
 * Simulated weekly goods-inward: any product at or below its reorder level is
 * brought back up to a healthy level, on a batch dated that day with a fresh
 * expiry — exactly what a weekly order from the distributor does.
 */
function replenish(
  db: Database,
  rnd: () => number,
  asOf: Date,
  products: Product[],
  skip: Set<string>,
): void {
  for (const product of products) {
    if (skip.has(product.id)) continue;
    const sellable = db.batches
      .find((b) => b.productId === product.id && isSellable(b))
      .sort((a, b) => b.expiry.localeCompare(a.expiry));
    const onHand = sellable.reduce((s, b) => s + b.qty, 0);
    if (onHand > product.reorderLevel * 1.5) continue;

    const target = Math.max(product.reorderLevel * 3, product.unitsPerPack * 3);
    const topUp = target - onHand;
    if (topUp <= 0) continue;

    const newest = sellable[0];
    // reuse the current lot if it still has a long life, else book a new one
    if (newest && rnd() < 0.45) {
      db.batches.update(newest.id, { qty: newest.qty + topUp });
      continue;
    }

    const reference = newest ?? db.batches.find((b) => b.productId === product.id)[0];
    const expiry = new Date(asOf);
    expiry.setMonth(expiry.getMonth() + 16 + Math.floor(rnd() * 14));

    db.batches.insert({
      productId: product.id,
      batchNo: `D${Math.floor(5000 + rnd() * 4000)}${String.fromCharCode(65 + Math.floor(rnd() * 26))}`,
      expiry: `${expiry.getFullYear()}-${String(expiry.getMonth() + 1).padStart(2, '0')}`,
      qty: topUp,
      mrp: reference?.mrp ?? 100,
      purchasePrice: reference?.purchasePrice ?? 74,
      sellingPrice: reference?.sellingPrice ?? reference?.mrp ?? 100,
      blocked: false,
      createdAt: asOf.toISOString(),
    });
  }
}

/**
 * After 90 days of simulated selling, some products are naturally exhausted.
 * Top most of them back up so the inventory reads like a working shop, while
 * leaving a deliberate handful low so the alerts screen has real content.
 */
function topUpStock(db: Database, rnd: () => number, runningLow: Set<string>): void {
  const products = db.products.all().filter((p) => p.active);

  products.forEach((product, i) => {
    const leaveLow = runningLow.has(product.id);

    // keep a few lots close to expiry so the expiry watchlist is not just
    // already-expired stock — this is the state you actually want to catch
    if (i % 19 === 4) {
      const soon = new Date();
      soon.setMonth(soon.getMonth() + 1 + (i % 2));
      const ref = db.batches.find((b) => b.productId === product.id)[0];
      db.batches.insert({
        productId: product.id,
        batchNo: `S${6000 + i}${String.fromCharCode(65 + (i % 26))}`,
        expiry: `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}`,
        qty: Math.max(2, product.unitsPerPack),
        mrp: ref?.mrp ?? 100,
        purchasePrice: ref?.purchasePrice ?? 74,
        sellingPrice: ref?.sellingPrice ?? ref?.mrp ?? 100,
        blocked: false,
      });
    }

    const batches = db.batches
      .find((b) => b.productId === product.id && isSellable(b))
      .sort((a, b) => b.expiry.localeCompare(a.expiry));
    const onHand = batches.reduce((s, b) => s + b.qty, 0);
    const target = leaveLow
      ? Math.max(1, Math.floor(product.reorderLevel * 0.5))
      : Math.max(product.reorderLevel * 2, product.unitsPerPack * 2) + Math.floor(rnd() * product.reorderLevel);

    if (onHand >= target) return;

    const newest = batches[0];
    if (newest) {
      db.batches.update(newest.id, { qty: newest.qty + (target - onHand) });
      return;
    }

    // Sold out completely over the 90 days — receive a fresh lot, otherwise the
    // product would sit permanently at zero and flood the low-stock list.
    const reference = db.batches.find((b) => b.productId === product.id)[0];
    const restockDate = new Date(Date.now() - Math.floor(rnd() * 20) * 86_400_000);
    const expiry = new Date();
    expiry.setMonth(expiry.getMonth() + 14 + Math.floor(rnd() * 12));

    db.batches.insert({
      productId: product.id,
      batchNo: `R${Math.floor(4000 + rnd() * 5000)}${String.fromCharCode(65 + Math.floor(rnd() * 26))}`,
      expiry: `${expiry.getFullYear()}-${String(expiry.getMonth() + 1).padStart(2, '0')}`,
      qty: target,
      mrp: reference?.mrp ?? 100,
      purchasePrice: reference?.purchasePrice ?? 74,
      sellingPrice: reference?.sellingPrice ?? reference?.mrp ?? 100,
      blocked: false,
      createdAt: restockDate.toISOString(),
    });
  });
}
