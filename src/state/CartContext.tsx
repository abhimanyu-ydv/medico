import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Batch, Customer, Product } from '../domain/types';
import { CartItem, cartKey, defaultBatchFor } from '../services/billing';
import { BillTotals, computeBill } from '../services/pricing';
import { sellableBatches } from '../services/stock';
import { useDb } from './DbContext';

type Discount = { type: 'percent' | 'amount'; value: number };

type CartValue = {
  items: CartItem[];
  customer: Customer | null;
  doctorName: string;
  prescriptionRef: string;
  notes: string;
  discount: Discount;
  totals: BillTotals;
  isEmpty: boolean;
  /** true when any line needs a prescription — the UI nags for a doctor name */
  needsPrescription: boolean;

  add: (product: Product, batch?: Batch, qty?: number) => { ok: boolean; message?: string };
  setQty: (key: string, qty: number) => void;
  setRate: (key: string, rate: number) => void;
  setLineDiscount: (key: string, pct: number) => void;
  changeBatch: (key: string, batch: Batch) => void;
  remove: (key: string) => void;
  clear: () => void;

  setCustomer: (c: Customer | null) => void;
  setDoctorName: (v: string) => void;
  setPrescriptionRef: (v: string) => void;
  setNotes: (v: string) => void;
  setDiscount: (d: Discount) => void;
  loadItems: (items: CartItem[]) => void;
};

const Ctx = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { db } = useDb();
  const [items, setItems] = useState<CartItem[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [doctorName, setDoctorName] = useState('');
  const [prescriptionRef, setPrescriptionRef] = useState('');
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState<Discount>({ type: 'percent', value: 0 });

  /**
   * Put `units` on the bill, filling batches first-expiring-first.
   *
   * One line per batch, because the batch number and expiry of what actually
   * leaves the shelf is what has to print on the bill and come off the stock
   * ledger. Returns how many units could not be placed.
   */
  const fillFEFO = useCallback(
    (
      prev: CartItem[],
      product: Product,
      units: number,
      first?: Batch,
      discountPct = 0,
    ): { items: CartItem[]; shortfall: number } => {
      const shelf = sellableBatches(db, product.id);
      const ordered = first ? [first, ...shelf.filter((b) => b.id !== first.id)] : shelf;

      const next = [...prev];
      let remaining = units;

      for (const batch of ordered) {
        if (remaining <= 0) break;

        const lineKey = cartKey(product.id, batch.id);
        const at = next.findIndex((i) => i.key === lineKey);
        const already = at >= 0 ? next[at].qty : 0;
        const room = db.settings.allowNegativeStock ? remaining : batch.qty - already;
        const take = Math.min(room, remaining);
        if (take <= 0) continue;

        remaining -= take;
        if (at >= 0) next[at] = { ...next[at], batch, qty: already + take };
        else
          next.push({
            key: lineKey,
            product,
            batch,
            qty: take,
            rate: batch.sellingPrice || batch.mrp,
            discountPct,
          });
      }

      return { items: next, shortfall: remaining };
    },
    [db],
  );

  const add = useCallback<CartValue['add']>(
    (product, batch, qty = 1) => {
      const chosen = batch ?? defaultBatchFor(db, product.id);
      if (!chosen) return { ok: false, message: `${product.name} has no sellable stock` };

      const live = db.batches.byId(chosen.id) ?? chosen;
      let result: { ok: boolean; message?: string } = { ok: true };

      setItems((prev) => {
        const { items: next, shortfall } = fillFEFO(prev, product, qty, live);
        if (shortfall >= qty) {
          result = { ok: false, message: `${product.name} is out of stock` };
          return prev;
        }
        result =
          shortfall > 0
            ? { ok: true, message: `Only ${qty - shortfall} unit(s) in stock — added those` }
            : { ok: true };
        return next;
      });

      return result;
    },
    [db, fillFEFO],
  );

  const patch = useCallback((key: string, fn: (i: CartItem) => CartItem) => {
    setItems((prev) => prev.map((i) => (i.key === key ? fn(i) : i)));
  }, []);

  /**
   * Quantity is not capped by the batch it started in.
   *
   * If the first-expiring lot only has 10 strips and the customer wants 50, the
   * chemist opens the next box — so the extra rolls onto its own line for the
   * next batch, first-expiring first. Each line still carries its own batch
   * number and expiry, which is what has to print on the bill.
   */
  const setQty = useCallback(
    (key: string, qty: number) => {
      setItems((prev) => {
        if (qty <= 0) return prev.filter((i) => i.key !== key);

        const target = prev.find((i) => i.key === key);
        if (!target) return prev;

        const live = db.batches.byId(target.batch.id) ?? target.batch;
        const capacity = db.settings.allowNegativeStock ? qty : live.qty;
        const capped = prev.map((i) => (i.key === key ? { ...i, batch: live, qty: Math.min(qty, capacity) } : i));
        if (qty <= capacity) return capped;

        // the batch on this line is now full — the rest comes off the next ones
        return fillFEFO(capped, target.product, qty - capacity, undefined, target.discountPct).items;
      });
    },
    [db, fillFEFO],
  );

  const value = useMemo<CartValue>(() => {
    const totals = computeBill(
      items.map((i) => ({
        qty: i.qty,
        rate: i.rate,
        mrp: i.batch.mrp,
        discountPct: i.discountPct,
        gstRate: i.product.gstRate,
      })),
      { billDiscountType: discount.type, billDiscountValue: discount.value, settings: db.settings },
    );

    return {
      items,
      customer,
      doctorName,
      prescriptionRef,
      notes,
      discount,
      totals,
      isEmpty: items.length === 0,
      needsPrescription: items.some((i) => i.product.prescriptionRequired),

      add,
      setQty,
      setRate: (key, rate) => patch(key, (i) => ({ ...i, rate: Math.max(0, rate) })),
      setLineDiscount: (key, pct) => patch(key, (i) => ({ ...i, discountPct: Math.max(0, Math.min(100, pct)) })),
      changeBatch: (key, batch) =>
        setItems((prev) => {
          const target = prev.find((i) => i.key === key);
          if (!target) return prev;
          const newKey = cartKey(target.product.id, batch.id);
          const merged = prev.filter((i) => i.key !== key && i.key !== newKey);
          const other = prev.find((i) => i.key === newKey && i.key !== key);
          return [
            ...merged,
            {
              ...target,
              key: newKey,
              batch,
              qty: target.qty + (other?.qty ?? 0),
              rate: batch.sellingPrice || batch.mrp,
            },
          ];
        }),
      remove: (key) => setItems((p) => p.filter((i) => i.key !== key)),
      clear: () => {
        setItems([]);
        setCustomer(null);
        setDoctorName('');
        setPrescriptionRef('');
        setNotes('');
        setDiscount({ type: 'percent', value: 0 });
      },

      setCustomer,
      setDoctorName,
      setPrescriptionRef,
      setNotes,
      setDiscount,
      loadItems: setItems,
    };
  }, [items, customer, doctorName, prescriptionRef, notes, discount, db.settings, add, patch, setQty]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
