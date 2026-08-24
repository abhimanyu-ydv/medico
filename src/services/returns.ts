import { Database } from '../db/database';
import { ID, PaymentMethod, ReturnKind, ReturnLine, Sale, SaleReturn, User } from '../domain/types';
import { round2 } from '../utils/format';
import { daysUntilExpiry, nowISO } from '../utils/dates';
import { docNo } from '../utils/id';
import { applyStockDelta } from './stock';

/**
 * Sale returns & exchanges.
 *
 * Real-counter rules baked in:
 *  • you can never return more than was sold (net of earlier returns),
 *  • the refund uses the *discounted* rate the customer actually paid,
 *  • damaged/opened goods are refunded but NOT put back on the shelf,
 *  • expired stock coming back is refunded and written off, never restocked,
 *  • returns outside the store's window are blocked with a clear reason.
 */

export interface ReturnDraftLine {
  saleLineIndex: number;
  qty: number;
  restock: boolean;
}

export interface CreateReturnInput {
  saleId: ID;
  lines: ReturnDraftLine[];
  kind: ReturnKind;
  refundMethod?: PaymentMethod;
  reason: string;
  user: User;
  /** for exchanges — the replacement bill raised right after */
  exchangeSaleId?: ID;
}

export const returnableQty = (sale: Sale, lineIndex: number): number => {
  const line = sale.lines[lineIndex];
  return line ? Math.max(0, line.qty - line.returnedQty) : 0;
};

export function returnEligibility(db: Database, sale: Sale): { ok: boolean; message?: string } {
  if (sale.status === 'cancelled') return { ok: false, message: 'This bill was cancelled' };
  if (sale.status === 'held') return { ok: false, message: 'Held bills cannot be returned — cancel instead' };
  const days = Math.floor((Date.now() - new Date(sale.date).getTime()) / 86_400_000);
  if (days > db.settings.returnWindowDays)
    return {
      ok: false,
      message: `Return window of ${db.settings.returnWindowDays} days has passed (bill is ${days} days old)`,
    };
  const anyLeft = sale.lines.some((_, i) => returnableQty(sale, i) > 0);
  if (!anyLeft) return { ok: false, message: 'Every item on this bill has already been returned' };
  return { ok: true };
}

/** Refund value for a line, mirroring the discounts applied on the original bill. */
export function refundForLine(sale: Sale, lineIndex: number, qty: number): number {
  const line = sale.lines[lineIndex];
  if (!line) return 0;
  const perUnit = line.qty > 0 ? line.lineTotal / line.qty : 0;
  // bill-level discount was spread proportionally, so mirror that share here
  const billShare =
    sale.billDiscountAmount > 0 && sale.lines.reduce((s, l) => s + l.lineTotal, 0) > 0
      ? sale.billDiscountAmount / sale.lines.reduce((s, l) => s + l.lineTotal, 0)
      : 0;
  return round2(perUnit * qty * (1 - billShare));
}

export function createReturn(
  db: Database,
  input: CreateReturnInput,
): { ok: true; doc: SaleReturn } | { ok: false; message: string } {
  const sale = db.sales.byId(input.saleId);
  if (!sale) return { ok: false, message: 'Original bill not found' };

  const eligibility = returnEligibility(db, sale);
  if (!eligibility.ok) return { ok: false, message: eligibility.message! };

  const drafts = input.lines.filter((l) => l.qty > 0);
  if (!drafts.length) return { ok: false, message: 'Select at least one item to return' };

  for (const d of drafts) {
    const max = returnableQty(sale, d.saleLineIndex);
    if (d.qty > max) {
      const name = sale.lines[d.saleLineIndex]?.name ?? 'Item';
      return { ok: false, message: `${name}: only ${max} unit(s) can still be returned` };
    }
  }

  const lines: ReturnLine[] = drafts.map((d) => {
    const src = sale.lines[d.saleLineIndex];
    const batch = db.batches.byId(src.batchId);
    // never put expired goods back into sellable stock
    const expired = batch ? daysUntilExpiry(batch.expiry) < 0 : true;
    return {
      saleLineIndex: d.saleLineIndex,
      productId: src.productId,
      name: src.name,
      batchId: src.batchId,
      batchNo: src.batchNo,
      qty: d.qty,
      rate: src.rate,
      gstRate: src.gstRate,
      refundAmount: refundForLine(sale, d.saleLineIndex, d.qty),
      restock: d.restock && !expired,
    };
  });

  const refundTotal = round2(lines.reduce((s, l) => s + l.refundAmount, 0));
  const { prefix, value } = db.nextNumber('return');

  const doc = db.returns.insert({
    returnNo: docNo(prefix, value),
    saleId: sale.id,
    invoiceNo: sale.invoiceNo,
    date: nowISO(),
    customerId: sale.customerId,
    lines,
    refundTotal,
    kind: input.kind,
    refundMethod: input.refundMethod,
    exchangeSaleId: input.exchangeSaleId,
    balancePayable: 0,
    reason: input.reason,
    userId: input.user.id,
    userName: input.user.fullName,
  });

  // put stock back where allowed, and log a write-off where not
  for (const line of lines) {
    if (line.restock) {
      applyStockDelta(db, {
        batchId: line.batchId,
        delta: line.qty,
        reason: 'sale-return',
        userId: input.user.id,
        refId: doc.id,
        note: `Return ${doc.returnNo} against ${sale.invoiceNo}`,
      });
    } else {
      db.movements.insert({
        productId: line.productId,
        batchId: line.batchId,
        delta: 0,
        reason: 'damage',
        refId: doc.id,
        userId: input.user.id,
        note: `Returned but not restocked (${input.reason}) — ${line.qty} unit(s)`,
      });
    }
  }

  // mark returned quantities on the original bill
  const updatedLines = sale.lines.map((l, i) => {
    const hit = lines.find((r) => r.saleLineIndex === i);
    return hit ? { ...l, returnedQty: l.returnedQty + hit.qty } : l;
  });
  const fullyReturned = updatedLines.every((l) => l.returnedQty >= l.qty);
  const anyReturned = updatedLines.some((l) => l.returnedQty > 0);
  db.sales.update(sale.id, {
    lines: updatedLines,
    status: fullyReturned ? 'returned' : anyReturned ? 'partially-returned' : sale.status,
  });

  // credit notes park the value on the patient's account for later use
  if (input.kind === 'credit-note' && sale.customerId) {
    db.customers.mutate(sale.customerId, (c) => ({ creditBalance: round2(c.creditBalance - refundTotal) }));
  }

  db.audit.insert({
    userId: input.user.id,
    userName: input.user.fullName,
    action: `return.${input.kind}`,
    entity: 'return',
    entityId: doc.id,
    detail: `${doc.returnNo} against ${sale.invoiceNo} · ₹${refundTotal.toFixed(2)}`,
  });

  void db.flushAll();
  return { ok: true, doc };
}

/** Link an exchange bill to its return and record any balance the customer still owes. */
export function linkExchange(db: Database, returnId: ID, newSaleId: ID): void {
  const doc = db.returns.byId(returnId);
  const sale = db.sales.byId(newSaleId);
  if (!doc || !sale) return;
  db.returns.update(returnId, {
    exchangeSaleId: newSaleId,
    kind: 'exchange',
    balancePayable: round2(Math.max(0, sale.total - doc.refundTotal)),
  });
  db.sales.update(newSaleId, { exchangeForReturnId: returnId });
}

export function returnsForSale(db: Database, saleId: ID): SaleReturn[] {
  return db.returns.find((r) => r.saleId === saleId).sort((a, b) => b.date.localeCompare(a.date));
}
