import { Database } from '../db/database';
import { Batch, ID, MovementReason, Product, YearMonth } from '../domain/types';
import { daysUntilExpiry, expiryStatus, fmtExpiry, isValidYearMonth } from '../utils/dates';

/**
 * Stock rules for a real counter:
 *  • never dispense an expired batch,
 *  • always pick the batch that expires first (FEFO) so nothing dies on the shelf,
 *  • every movement is logged so you can answer "where did those 6 strips go?".
 */

export interface BatchWithProduct extends Batch {
  product: Product;
}

export const isSellable = (b: Batch): boolean =>
  !b.blocked && b.qty > 0 && isValidYearMonth(b.expiry) && daysUntilExpiry(b.expiry) >= 0;

/**
 * Batch number for stock that arrived without one printed on the strip.
 *
 * Derived from the expiry rather than a random counter on purpose: two
 * deliveries of the same product expiring in the same month are, without a
 * printed batch number, the same lot as far as the counter is concerned — so
 * they merge into one batch instead of fragmenting the shelf into look-alike
 * rows nobody can tell apart.
 */
export function autoBatchNo(expiry: YearMonth): string {
  return isValidYearMonth(expiry) ? `AUTO-${fmtExpiry(expiry).replace('/', '')}` : 'AUTO';
}

/** The batch number to store — what was typed, or a generated one when blank. */
export const resolveBatchNo = (typed: string, expiry: YearMonth): string =>
  typed.trim() ? typed.trim().toUpperCase() : autoBatchNo(expiry);

/** Batches ready to sell, first-expiring first. */
export function sellableBatches(db: Database, productId: ID): Batch[] {
  return db.batches
    .find((b) => b.productId === productId && isSellable(b))
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
}

export function allBatches(db: Database, productId: ID): Batch[] {
  return db.batches
    .find((b) => b.productId === productId)
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
}

export function stockOnHand(db: Database, productId: ID): number {
  return sellableBatches(db, productId).reduce((s, b) => s + b.qty, 0);
}

/** Total units including expired/blocked — what's physically on the shelf. */
export function physicalStock(db: Database, productId: ID): number {
  return allBatches(db, productId).reduce((s, b) => s + b.qty, 0);
}

export interface Allocation {
  batch: Batch;
  qty: number;
}

/** Split a requested quantity across batches, FEFO. */
export function allocateFEFO(
  db: Database,
  productId: ID,
  qty: number,
): { allocations: Allocation[]; shortfall: number } {
  let remaining = qty;
  const allocations: Allocation[] = [];
  for (const batch of sellableBatches(db, productId)) {
    if (remaining <= 0) break;
    const take = Math.min(batch.qty, remaining);
    allocations.push({ batch, qty: take });
    remaining -= take;
  }
  return { allocations, shortfall: Math.max(0, remaining) };
}

/**
 * Apply a stock change and write the audit movement.
 * `delta` is negative for sales, positive for receipts/returns.
 */
export function applyStockDelta(
  db: Database,
  args: {
    batchId: ID;
    delta: number;
    reason: MovementReason;
    userId: ID;
    refId?: ID;
    note?: string;
    allowNegative?: boolean;
  },
): Batch | undefined {
  const batch = db.batches.byId(args.batchId);
  if (!batch) return undefined;

  const next = batch.qty + args.delta;
  if (next < 0 && !args.allowNegative) {
    throw new Error(`Insufficient stock in batch ${batch.batchNo} (have ${batch.qty}, need ${-args.delta})`);
  }

  const updated = db.batches.update(batch.id, { qty: Math.max(0, next) });
  db.movements.insert({
    productId: batch.productId,
    batchId: batch.id,
    delta: args.delta,
    reason: args.reason,
    refId: args.refId,
    userId: args.userId,
    note: args.note,
  });
  return updated;
}

/* ── Alert queries (dashboard + alerts screen) ───────────────────── */

export interface ExpiryAlert {
  batch: Batch;
  product: Product;
  days: number;
  status: ReturnType<typeof expiryStatus>;
  value: number;
}

export function expiryAlerts(db: Database, withinDays: number): ExpiryAlert[] {
  const { expiryCriticalDays, expiryWarnDays } = db.settings;
  return db.batches
    .find((b) => b.qty > 0 && isValidYearMonth(b.expiry) && daysUntilExpiry(b.expiry) <= withinDays)
    .map((batch) => {
      const product = db.products.byId(batch.productId);
      return product
        ? {
            batch,
            product,
            days: daysUntilExpiry(batch.expiry),
            status: expiryStatus(batch.expiry, expiryCriticalDays, expiryWarnDays),
            value: batch.qty * batch.purchasePrice,
          }
        : null;
    })
    .filter((x): x is ExpiryAlert => x !== null)
    .sort((a, b) => a.days - b.days);
}

export interface LowStockAlert {
  product: Product;
  onHand: number;
  reorderLevel: number;
}

export function lowStockAlerts(db: Database): LowStockAlert[] {
  return db.products
    .find((p) => p.active)
    .map((product) => ({
      product,
      onHand: stockOnHand(db, product.id),
      reorderLevel: product.reorderLevel || db.settings.defaultReorderLevel,
    }))
    .filter((a) => a.onHand <= a.reorderLevel)
    .sort((a, b) => a.onHand - b.onHand);
}

/**
 * Stock that hasn't moved in `days` — money sleeping on the shelf.
 *
 * Stock only counts as dead once it has had a fair chance to sell: goods
 * received inside the window are excluded, otherwise a delivery that arrived
 * yesterday (or a freshly set-up store) would report its entire catalogue as
 * dead capital.
 */
export function deadStock(db: Database, days = 90): { product: Product; onHand: number; value: number }[] {
  const cutoff = Date.now() - days * 86_400_000;
  const soldRecently = new Set(
    db.movements
      .find((m) => m.reason === 'sale' && new Date(m.createdAt).getTime() >= cutoff)
      .map((m) => m.productId),
  );

  return db.products
    .find((p) => p.active && !soldRecently.has(p.id))
    .map((product) => {
      const batches = allBatches(db, product.id);
      const onHand = batches.reduce((s, b) => s + b.qty, 0);
      const newestReceipt = batches.reduce((latest, b) => (b.createdAt > latest ? b.createdAt : latest), '');
      return {
        product,
        onHand,
        value: batches.reduce((s, b) => s + b.qty * b.purchasePrice, 0),
        settled: newestReceipt !== '' && new Date(newestReceipt).getTime() < cutoff,
      };
    })
    .filter((x) => x.onHand > 0 && x.settled)
    .map(({ product, onHand, value }) => ({ product, onHand, value }))
    .sort((a, b) => b.value - a.value);
}

export function inventoryValuation(db: Database): { cost: number; retail: number; units: number } {
  return db.batches.all().reduce(
    (acc, b) => ({
      cost: acc.cost + b.qty * b.purchasePrice,
      retail: acc.retail + b.qty * b.sellingPrice,
      units: acc.units + b.qty,
    }),
    { cost: 0, retail: 0, units: 0 },
  );
}

/** Same-salt alternatives — what you offer when a brand is out of stock. */
export function substitutes(db: Database, product: Product, limit = 6): Product[] {
  if (!product.composition) return [];
  const key = product.composition.toLowerCase().trim();
  return db.products
    .find((p) => p.id !== product.id && p.active && (p.composition ?? '').toLowerCase().trim() === key)
    .filter((p) => stockOnHand(db, p.id) > 0)
    .slice(0, limit);
}
