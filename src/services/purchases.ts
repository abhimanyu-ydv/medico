import { Database } from '../db/database';
import { ID, Purchase, PurchaseLine, User } from '../domain/types';
import { dayKey, nowISO, isValidYearMonth, normaliseExpiryInput } from '../utils/dates';
import { round2 } from '../utils/format';
import { resolveBatchNo } from './stock';

/**
 * Goods receipt (purchase entry).
 *
 * Receiving stock creates one batch per line — that's what makes expiry
 * tracking and FEFO possible later. Free goods (the "10+1" scheme every
 * distributor runs) are added to quantity at zero cost so margins stay honest.
 */

export interface PurchaseDraftLine extends PurchaseLine {
  key: string;
}

export function lineTotals(line: PurchaseLine) {
  const gross = round2(line.purchasePrice * line.qty);
  const discount = round2((gross * (line.discountPct || 0)) / 100);
  const taxable = round2(gross - discount);
  const tax = round2((taxable * line.gstRate) / 100);
  return { gross, discount, taxable, tax, total: round2(taxable + tax) };
}

export function purchaseTotals(lines: PurchaseLine[]) {
  return lines.reduce(
    (acc, line) => {
      const t = lineTotals(line);
      return {
        subtotal: round2(acc.subtotal + t.taxable),
        taxTotal: round2(acc.taxTotal + t.tax),
        total: round2(acc.total + t.total),
        units: acc.units + line.qty + line.freeQty,
      };
    },
    { subtotal: 0, taxTotal: 0, total: 0, units: 0 },
  );
}

/**
 * Supplier and invoice number are optional — plenty of stock arrives from a
 * walk-in rep or a neighbouring store with no bill in hand, and blocking the
 * receipt over paperwork just means the stock never gets entered at all.
 * Batch numbers are generated from the expiry when the strip doesn't carry one.
 */
export function validatePurchase(lines: PurchaseLine[]): string | null {
  if (!lines.length) return 'Add at least one product';
  for (const line of lines) {
    if (!isValidYearMonth(line.expiry)) return `${line.productName}: enter expiry as MM/YY`;
    if (line.qty <= 0) return `${line.productName}: quantity must be more than zero`;
    if (line.mrp <= 0) return `${line.productName}: MRP is required`;
    if (line.purchasePrice > line.mrp) return `${line.productName}: purchase price is higher than MRP`;
  }
  return null;
}

/** GRN-260816-01 — a receipt reference for stock that came without a bill. */
export function autoInvoiceNo(db: Database): string {
  const today = dayKey();
  const seq = db.purchases.find((p) => dayKey(p.date) === today).length + 1;
  return `GRN-${today.replace(/-/g, '').slice(2)}-${String(seq).padStart(2, '0')}`;
}

/**
 * The dealer on the receipt: the one picked from the list, the one already on
 * file under that name, or a new one created on the spot. Typing a name nobody
 * has dealt with before is normal — a rep walks in, the stock still has to go
 * in, and stopping to fill a supplier form first is how stock stops getting
 * entered at all. Details (GSTIN, licence) can be added later.
 */
function resolveSupplier(db: Database, supplierId?: ID, supplierName?: string) {
  if (supplierId) return db.suppliers.byId(supplierId);

  const name = (supplierName ?? '').trim();
  if (!name) return undefined;

  const known = db.suppliers.first((s) => s.name.trim().toLowerCase() === name.toLowerCase());
  return known ?? db.suppliers.insert({ name, outstanding: 0 });
}

export function commitPurchase(
  db: Database,
  input: {
    supplierId?: ID;
    /** free-typed dealer name — created if it isn't on file yet */
    supplierName?: string;
    invoiceNo: string;
    lines: PurchaseLine[];
    paid: number;
    notes?: string;
    user: User;
  },
): { ok: true; purchase: Purchase } | { ok: false; message: string } {
  // the screen keeps expiry as the chemist reads it off the pack (04/27);
  // storage wants 2027-04, and the batch number is derived from that
  const lines = input.lines.map((l) => {
    const expiry = normaliseExpiryInput(l.expiry);
    return { ...l, expiry, batchNo: resolveBatchNo(l.batchNo, expiry) };
  });

  const problem = validatePurchase(lines);
  if (problem) return { ok: false, message: problem };

  const supplier = resolveSupplier(db, input.supplierId, input.supplierName);
  if (input.supplierId && !supplier) return { ok: false, message: 'Supplier not found' };

  const totals = purchaseTotals(lines);

  const purchase = db.purchases.insert({
    invoiceNo: input.invoiceNo.trim() || autoInvoiceNo(db),
    supplierId: supplier?.id,
    supplierName: supplier?.name ?? 'No dealer',
    date: nowISO(),
    lines,
    subtotal: totals.subtotal,
    taxTotal: totals.taxTotal,
    total: totals.total,
    paid: input.paid,
    userId: input.user.id,
    notes: input.notes,
  });

  for (const line of lines) {
    const qty = line.qty + (line.freeQty || 0);
    // free goods dilute the effective cost per unit
    const effectiveCost = qty > 0 ? round2((line.purchasePrice * line.qty) / qty) : line.purchasePrice;

    const existing = db.batches.first(
      (b) => b.productId === line.productId && b.batchNo.toUpperCase() === line.batchNo.toUpperCase() && b.expiry === line.expiry,
    );

    if (existing) {
      // Topping up a batch must not rewrite what the stock already on the shelf
      // cost — margin and profit are read off this figure. Blend the two lots.
      const merged = existing.qty + qty;
      const blendedCost =
        merged > 0
          ? round2((existing.qty * existing.purchasePrice + line.purchasePrice * line.qty) / merged)
          : effectiveCost;

      // a batch priced at MRP follows the new MRP; a price set by hand stays put
      const trackedMrp = !existing.sellingPrice || existing.sellingPrice === existing.mrp;

      db.batches.update(existing.id, {
        qty: merged,
        mrp: line.mrp,
        purchasePrice: blendedCost,
        sellingPrice: trackedMrp ? line.mrp : existing.sellingPrice,
        // a receipt without a dealer must not erase the dealer already on file
        supplierId: supplier?.id ?? existing.supplierId,
        purchaseId: purchase.id,
      });
      db.movements.insert({
        productId: line.productId,
        batchId: existing.id,
        delta: qty,
        reason: 'purchase',
        refId: purchase.id,
        userId: input.user.id,
        note: `GRN ${purchase.invoiceNo}`,
      });
    } else {
      const batch = db.batches.insert({
        productId: line.productId,
        batchNo: line.batchNo,
        expiry: line.expiry,
        qty,
        mrp: line.mrp,
        purchasePrice: effectiveCost,
        sellingPrice: line.mrp,
        supplierId: supplier?.id,
        purchaseId: purchase.id,
        blocked: false,
      });
      db.movements.insert({
        productId: line.productId,
        batchId: batch.id,
        delta: qty,
        reason: 'purchase',
        refId: purchase.id,
        userId: input.user.id,
        note: `GRN ${purchase.invoiceNo}`,
      });
    }
  }

  // No dealer on the receipt means no ledger to owe money to.
  const outstanding = round2(totals.total - input.paid);
  if (supplier && outstanding !== 0) {
    db.suppliers.mutate(supplier.id, (s) => ({ outstanding: round2(s.outstanding + outstanding) }));
  }

  db.audit.insert({
    userId: input.user.id,
    userName: input.user.fullName,
    action: 'purchase.create',
    entity: 'purchase',
    entityId: purchase.id,
    detail: `${purchase.invoiceNo} from ${purchase.supplierName} · ₹${totals.total.toFixed(2)}`,
  });

  void db.flushAll();
  return { ok: true, purchase };
}
