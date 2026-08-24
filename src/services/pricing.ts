import { Payment, SaleLine, Settings } from '../domain/types';
import { round2 } from '../utils/format';

/**
 * All money maths lives here.
 *
 * Indian retail pharmacy convention: MRP is *inclusive* of GST, so tax is
 * back-calculated out of the line total rather than added on top. Flip
 * `settings.pricesIncludeTax` for exclusive pricing.
 */

export interface DraftLine {
  qty: number;
  /** price charged per unit before discount (normally MRP) */
  rate: number;
  mrp: number;
  discountPct: number;
  gstRate: number;
}

export interface LineTotals {
  gross: number; // rate × qty
  discountAmount: number;
  lineTotal: number; // what the customer pays for this line
  taxableValue: number;
  taxAmount: number;
}

export function computeLine(line: DraftLine, pricesIncludeTax = true): LineTotals {
  const gross = round2(line.rate * line.qty);
  const discountAmount = round2((gross * clampPct(line.discountPct)) / 100);
  const net = round2(gross - discountAmount);

  if (pricesIncludeTax) {
    const taxable = round2(net / (1 + line.gstRate / 100));
    return {
      gross,
      discountAmount,
      lineTotal: net,
      taxableValue: taxable,
      taxAmount: round2(net - taxable),
    };
  }
  const tax = round2((net * line.gstRate) / 100);
  return {
    gross,
    discountAmount,
    lineTotal: round2(net + tax),
    taxableValue: net,
    taxAmount: tax,
  };
}

export const clampPct = (n: number): number => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));

export interface BillTotals {
  subtotal: number; // gross of all lines, before any discount
  lineDiscountTotal: number;
  afterLineDiscount: number;
  billDiscountAmount: number;
  taxableTotal: number;
  taxTotal: number;
  cgst: number;
  sgst: number;
  roundOff: number;
  total: number;
  /** GST slab → { taxable, tax } for the invoice tax summary */
  taxBreakup: Record<string, { taxable: number; tax: number }>;
  itemCount: number;
  unitCount: number;
  savings: number;
}

export function computeBill(
  lines: Pick<SaleLine, 'qty' | 'rate' | 'mrp' | 'discountPct' | 'gstRate'>[],
  opts: {
    billDiscountType: 'percent' | 'amount';
    billDiscountValue: number;
    settings: Pick<Settings, 'pricesIncludeTax' | 'roundOffEnabled'>;
  },
): BillTotals {
  const computed = lines.map((l) => ({ line: l, t: computeLine(l, opts.settings.pricesIncludeTax) }));

  const subtotal = round2(computed.reduce((s, c) => s + c.t.gross, 0));
  const lineDiscountTotal = round2(computed.reduce((s, c) => s + c.t.discountAmount, 0));
  const afterLineDiscount = round2(computed.reduce((s, c) => s + c.t.lineTotal, 0));

  const rawBillDiscount =
    opts.billDiscountType === 'percent'
      ? (afterLineDiscount * clampPct(opts.billDiscountValue)) / 100
      : Math.max(0, opts.billDiscountValue || 0);
  const billDiscountAmount = round2(Math.min(rawBillDiscount, afterLineDiscount));

  // Spread the bill-level discount across lines so GST stays correct per slab.
  const factor = afterLineDiscount > 0 ? (afterLineDiscount - billDiscountAmount) / afterLineDiscount : 1;

  const taxBreakup: BillTotals['taxBreakup'] = {};
  let taxableTotal = 0;
  let taxTotal = 0;

  for (const { line, t } of computed) {
    const taxable = round2(t.taxableValue * factor);
    const tax = round2(t.taxAmount * factor);
    taxableTotal += taxable;
    taxTotal += tax;
    const key = String(line.gstRate);
    const slot = taxBreakup[key] ?? { taxable: 0, tax: 0 };
    taxBreakup[key] = { taxable: round2(slot.taxable + taxable), tax: round2(slot.tax + tax) };
  }

  taxableTotal = round2(taxableTotal);
  taxTotal = round2(taxTotal);

  const beforeRound = round2(taxableTotal + taxTotal);
  const rounded = opts.settings.roundOffEnabled ? Math.round(beforeRound) : beforeRound;
  const roundOff = round2(rounded - beforeRound);

  const mrpTotal = round2(lines.reduce((s, l) => s + l.mrp * l.qty, 0));

  return {
    subtotal,
    lineDiscountTotal,
    afterLineDiscount,
    billDiscountAmount,
    taxableTotal,
    taxTotal,
    cgst: round2(taxTotal / 2),
    sgst: round2(taxTotal / 2),
    roundOff,
    total: round2(rounded),
    taxBreakup,
    itemCount: lines.length,
    unitCount: lines.reduce((s, l) => s + l.qty, 0),
    savings: round2(Math.max(0, mrpTotal - rounded)),
  };
}

export const paymentsTotal = (payments: Payment[]): number =>
  round2(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));

/** Cash tendered → change due. */
export const changeDue = (tendered: number, payable: number): number => round2(Math.max(0, tendered - payable));

/** Margin helpers for the reports screen. */
export const marginPct = (sellingPrice: number, purchasePrice: number): number =>
  sellingPrice > 0 ? round2(((sellingPrice - purchasePrice) / sellingPrice) * 100) : 0;
