import { Database } from '../db/database';
import {
  Batch,
  Customer,
  ID,
  Payment,
  Product,
  Sale,
  SaleLine,
  SaleStatus,
  User,
} from '../domain/types';
import { docNo } from '../utils/id';
import { round2 } from '../utils/format';
import { nowISO } from '../utils/dates';
import { computeBill, computeLine, paymentsTotal } from './pricing';
import { applyStockDelta, isSellable } from './stock';

/** One row in the billing cart. Batch is chosen explicitly (FEFO by default). */
export interface CartItem {
  key: string;
  product: Product;
  batch: Batch;
  qty: number;
  /** unit price actually charged (defaults to batch selling price) */
  rate: number;
  discountPct: number;
}

export const cartKey = (productId: ID, batchId: ID) => `${productId}::${batchId}`;

export interface CommitSaleInput {
  items: CartItem[];
  payments: Payment[];
  billDiscountType: 'percent' | 'amount';
  billDiscountValue: number;
  customer?: Customer | null;
  doctorName?: string;
  prescriptionRef?: string;
  notes?: string;
  user: User;
  status?: SaleStatus;
  exchangeForReturnId?: ID;
  /** credit sale: allow paidTotal < total */
  allowDue?: boolean;
}

export interface CommitSaleResult {
  ok: boolean;
  sale?: Sale;
  message?: string;
}

/** Validate a cart against live stock — run before taking payment. */
export function validateCart(db: Database, items: CartItem[]): string | null {
  if (items.length === 0) return 'Add at least one item to the bill';
  for (const item of items) {
    const batch = db.batches.byId(item.batch.id);
    if (!batch) return `${item.product.name}: batch no longer exists`;
    if (!isSellable(batch)) return `${item.product.name} (batch ${batch.batchNo}) is expired or blocked`;
    if (item.qty <= 0) return `${item.product.name}: quantity must be at least 1`;
    if (batch.qty < item.qty && !db.settings.allowNegativeStock)
      return `${item.product.name}: only ${batch.qty} unit(s) left in batch ${batch.batchNo}`;
  }
  return null;
}

export function buildSaleLines(items: CartItem[], pricesIncludeTax: boolean): SaleLine[] {
  return items.map((item) => {
    const t = computeLine(
      { qty: item.qty, rate: item.rate, mrp: item.batch.mrp, discountPct: item.discountPct, gstRate: item.product.gstRate },
      pricesIncludeTax,
    );
    return {
      productId: item.product.id,
      name: item.product.name,
      form: item.product.form,
      strength: item.product.strength,
      packSize: item.product.packSize,
      batchId: item.batch.id,
      batchNo: item.batch.batchNo,
      expiry: item.batch.expiry,
      hsn: item.product.hsn,
      qty: item.qty,
      mrp: item.batch.mrp,
      rate: item.rate,
      discountPct: item.discountPct,
      gstRate: item.product.gstRate,
      taxableValue: t.taxableValue,
      taxAmount: t.taxAmount,
      lineTotal: t.lineTotal,
      returnedQty: 0,
    };
  });
}

/**
 * Persist a sale: writes the invoice, deducts stock batch-by-batch, records
 * movements, updates customer loyalty/credit and the patient's last visit.
 */
export function commitSale(db: Database, input: CommitSaleInput): CommitSaleResult {
  const problem = validateCart(db, input.items);
  if (problem) return { ok: false, message: problem };

  const lines = buildSaleLines(input.items, db.settings.pricesIncludeTax);
  const totals = computeBill(lines, {
    billDiscountType: input.billDiscountType,
    billDiscountValue: input.billDiscountValue,
    settings: db.settings,
  });

  const paidTotal = paymentsTotal(input.payments);
  const dueAmount = round2(totals.total - paidTotal);
  if (dueAmount > 0.01 && !input.allowDue) {
    return { ok: false, message: `Payment short by ₹${dueAmount.toFixed(2)}` };
  }

  const { prefix, value } = db.nextNumber('invoice');
  const invoiceNo = docNo(prefix, value);

  const sale = db.sales.insert({
    invoiceNo,
    date: nowISO(),
    customerId: input.customer?.id,
    patientId: input.customer?.patientId,
    customerName: input.customer?.name,
    customerPhone: input.customer?.phone,
    doctorName: input.doctorName,
    prescriptionRef: input.prescriptionRef,
    lines,
    subtotal: totals.subtotal,
    lineDiscountTotal: totals.lineDiscountTotal,
    billDiscountType: input.billDiscountType,
    billDiscountValue: input.billDiscountValue,
    billDiscountAmount: totals.billDiscountAmount,
    taxableTotal: totals.taxableTotal,
    taxTotal: totals.taxTotal,
    cgst: totals.cgst,
    sgst: totals.sgst,
    roundOff: totals.roundOff,
    total: totals.total,
    paidTotal,
    dueAmount: Math.max(0, dueAmount),
    payments: input.payments,
    status: input.status ?? 'completed',
    userId: input.user.id,
    userName: input.user.fullName,
    notes: input.notes,
    exchangeForReturnId: input.exchangeForReturnId,
  });

  for (const item of input.items) {
    applyStockDelta(db, {
      batchId: item.batch.id,
      delta: -item.qty,
      reason: 'sale',
      userId: input.user.id,
      refId: sale.id,
      allowNegative: db.settings.allowNegativeStock,
    });
  }

  if (input.customer) {
    const points = Math.floor(totals.total / 100) * db.settings.loyaltyPointsPerHundred;
    db.customers.mutate(input.customer.id, (c) => ({
      lastVisitAt: sale.date,
      loyaltyPoints: c.loyaltyPoints + points,
      creditBalance: round2(c.creditBalance + Math.max(0, dueAmount)),
    }));
  }

  db.audit.insert({
    userId: input.user.id,
    userName: input.user.fullName,
    action: 'sale.create',
    entity: 'sale',
    entityId: sale.id,
    detail: `${invoiceNo} · ₹${totals.total.toFixed(2)} · ${lines.length} item(s)`,
  });

  void db.flushAll();
  return { ok: true, sale };
}

/** Park a bill (customer stepped away / waiting for prescription). */
export function holdSale(db: Database, input: Omit<CommitSaleInput, 'payments'>): CommitSaleResult {
  return commitSale(db, { ...input, payments: [], status: 'held', allowDue: true });
}

export function resumeHeldSale(db: Database, saleId: ID): CartItem[] {
  const sale = db.sales.byId(saleId);
  if (!sale) return [];
  return sale.lines
    .map((l) => {
      const product = db.products.byId(l.productId);
      const batch = db.batches.byId(l.batchId);
      if (!product || !batch) return null;
      return {
        key: cartKey(product.id, batch.id),
        product,
        batch,
        qty: l.qty,
        rate: l.rate,
        discountPct: l.discountPct,
      } as CartItem;
    })
    .filter((x): x is CartItem => x !== null);
}

/** Cancel an unpaid/held bill and put the stock back. */
export function cancelSale(db: Database, saleId: ID, user: User, reason: string): boolean {
  const sale = db.sales.byId(saleId);
  if (!sale || sale.status === 'cancelled') return false;

  if (sale.status !== 'held') {
    for (const line of sale.lines) {
      applyStockDelta(db, {
        batchId: line.batchId,
        delta: line.qty - line.returnedQty,
        reason: 'adjustment',
        userId: user.id,
        refId: sale.id,
        note: `Cancelled ${sale.invoiceNo}`,
      });
    }
  } else {
    for (const line of sale.lines) {
      applyStockDelta(db, {
        batchId: line.batchId,
        delta: line.qty,
        reason: 'adjustment',
        userId: user.id,
        refId: sale.id,
        note: `Released held bill ${sale.invoiceNo}`,
      });
    }
  }

  db.sales.update(saleId, { status: 'cancelled', notes: `${sale.notes ?? ''}\nCancelled: ${reason}`.trim() });
  db.audit.insert({
    userId: user.id,
    userName: user.fullName,
    action: 'sale.cancel',
    entity: 'sale',
    entityId: saleId,
    detail: reason,
  });
  return true;
}

/** Batch suggestion for a product: first-expiring sellable batch. */
export function defaultBatchFor(db: Database, productId: ID): Batch | undefined {
  return db.batches
    .find((b) => b.productId === productId && isSellable(b))
    .sort((a, b) => a.expiry.localeCompare(b.expiry))[0];
}
