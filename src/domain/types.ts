/**
 * Domain model for the whole application.
 * Every persisted record carries `id`, `createdAt`, `updatedAt` (see BaseRecord).
 */

export type ID = string;
export type ISODate = string; // '2026-08-15T10:00:00.000Z'
export type YearMonth = string; // '2027-04' — how drug expiry is actually printed

export interface BaseRecord {
  id: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/* ── People & access ─────────────────────────────────────────────── */

export type Role = 'admin' | 'pharmacist' | 'cashier';

export interface User extends BaseRecord {
  username: string;
  fullName: string;
  role: Role;
  /** salted hash — plain passwords are never stored */
  passwordHash: string;
  salt: string;
  phone?: string;
  /** pharmacist registration no. — printed on invoices where required */
  regNo?: string;
  active: boolean;
  lastLoginAt?: ISODate;
  failedAttempts: number;
  lockedUntil?: ISODate;
}

export interface Customer extends BaseRecord {
  /** human-facing patient id, e.g. PT-000124 — searchable & printed on bills */
  patientId: string;
  name: string;
  phone: string;
  altPhone?: string;
  email?: string;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  address?: string;
  /** clinical context that matters at the counter */
  allergies?: string;
  chronicConditions?: string;
  bloodGroup?: string;
  doctorName?: string;
  notes?: string;
  creditBalance: number;
  loyaltyPoints: number;
  lastVisitAt?: ISODate;
}

export interface Supplier extends BaseRecord {
  name: string;
  phone?: string;
  email?: string;
  gstin?: string;
  address?: string;
  drugLicenseNo?: string;
  outstanding: number;
}

/* ── Catalogue & stock ───────────────────────────────────────────── */

export type ProductForm =
  | 'tablet'
  | 'capsule'
  | 'syrup'
  | 'suspension'
  | 'injection'
  | 'tube'
  | 'cream'
  | 'ointment'
  | 'gel'
  | 'drops'
  | 'spray'
  | 'inhaler'
  | 'sachet'
  | 'powder'
  | 'lotion'
  | 'soap'
  | 'device'
  | 'kit'
  | 'other';

export type ProductCategory =
  | 'medicine'
  | 'supplement'
  | 'ayurvedic'
  | 'personal-care'
  | 'baby-care'
  | 'feminine-care'
  | 'surgical'
  | 'device'
  | 'general';

/** Drug schedule — drives the "prescription required" prompt at billing. */
export type ScheduleType = 'OTC' | 'H' | 'H1' | 'X' | 'NA';

export interface Product extends BaseRecord {
  name: string;
  /** salt / composition — powers substitute suggestions */
  composition?: string;
  manufacturer?: string;
  category: ProductCategory;
  form: ProductForm;
  /** strength as printed: '500 mg', '10 mg/5 ml', '2 %' */
  strength?: string;
  /** '10 tablets', '100 ml', '30 g' */
  packSize?: string;
  /** loose units in a pack — lets you sell 4 tablets out of a strip of 15 */
  unitsPerPack: number;
  /** can this be split out of the pack at all? */
  loose: boolean;
  hsn?: string;
  gstRate: number; // 0 | 5 | 12 | 18
  schedule: ScheduleType;
  prescriptionRequired: boolean;
  rack?: string;
  barcode?: string;
  reorderLevel: number;
  active: boolean;
  /** free-text search helpers (brand aliases, common misspellings) */
  aliases?: string[];
}

export interface Batch extends BaseRecord {
  productId: ID;
  batchNo: string;
  expiry: YearMonth;
  mfgDate?: YearMonth;
  /** stock on hand in *units* (not packs) */
  qty: number;
  mrp: number;
  purchasePrice: number;
  /** selling price per unit; defaults to MRP */
  sellingPrice: number;
  supplierId?: ID;
  purchaseId?: ID;
  /** batch pulled from sale (expired / recalled / damaged) */
  blocked: boolean;
}

export type MovementReason =
  | 'purchase'
  | 'sale'
  | 'sale-return'
  | 'purchase-return'
  | 'adjustment'
  | 'expiry-writeoff'
  | 'damage'
  | 'opening';

export interface StockMovement extends BaseRecord {
  productId: ID;
  batchId: ID;
  /** positive = stock in, negative = stock out */
  delta: number;
  reason: MovementReason;
  refId?: ID; // sale / purchase / return id
  userId: ID;
  note?: string;
}

/* ── Purchases ───────────────────────────────────────────────────── */

export interface PurchaseLine {
  productId: ID;
  productName: string;
  batchNo: string;
  expiry: YearMonth;
  qty: number;
  freeQty: number;
  purchasePrice: number;
  mrp: number;
  gstRate: number;
  discountPct: number;
}

export interface Purchase extends BaseRecord {
  invoiceNo: string;
  /** absent when stock was received without a dealer on record */
  supplierId?: ID;
  supplierName: string;
  date: ISODate;
  lines: PurchaseLine[];
  subtotal: number;
  taxTotal: number;
  total: number;
  paid: number;
  userId: ID;
  notes?: string;
}

/* ── Selling ─────────────────────────────────────────────────────── */

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'wallet' | 'netbanking' | 'cheque' | 'credit';

export interface Payment {
  method: PaymentMethod;
  amount: number;
  /** UPI txn id, last 4 of card, cheque no… */
  ref?: string;
}

export interface SaleLine {
  productId: ID;
  name: string;
  /** snapshot so an old bill still prints correctly after a catalogue edit */
  form: ProductForm;
  strength?: string;
  packSize?: string;
  batchId: ID;
  batchNo: string;
  expiry: YearMonth;
  hsn?: string;
  qty: number;
  mrp: number;
  /** price charged per unit before line discount */
  rate: number;
  discountPct: number;
  gstRate: number;
  /** computed */
  taxableValue: number;
  taxAmount: number;
  lineTotal: number;
  returnedQty: number;
}

export type SaleStatus = 'completed' | 'held' | 'returned' | 'partially-returned' | 'cancelled';

export interface Sale extends BaseRecord {
  invoiceNo: string;
  date: ISODate;
  customerId?: ID;
  patientId?: string;
  customerName?: string;
  customerPhone?: string;
  doctorName?: string;
  prescriptionRef?: string;
  lines: SaleLine[];
  subtotal: number; // sum of MRP * qty
  lineDiscountTotal: number;
  billDiscountType: 'percent' | 'amount';
  billDiscountValue: number;
  billDiscountAmount: number;
  taxableTotal: number;
  taxTotal: number;
  cgst: number;
  sgst: number;
  roundOff: number;
  total: number;
  paidTotal: number;
  dueAmount: number;
  payments: Payment[];
  status: SaleStatus;
  userId: ID;
  userName: string;
  notes?: string;
  /** set when this bill is the "new items" half of an exchange */
  exchangeForReturnId?: ID;
}

export interface ReturnLine {
  saleLineIndex: number;
  productId: ID;
  name: string;
  batchId: ID;
  batchNo: string;
  qty: number;
  rate: number;
  gstRate: number;
  refundAmount: number;
  /** false for damaged / opened goods — refunded but not put back on the shelf */
  restock: boolean;
}

export type ReturnKind = 'refund' | 'exchange' | 'credit-note';

export interface SaleReturn extends BaseRecord {
  returnNo: string;
  saleId: ID;
  invoiceNo: string;
  date: ISODate;
  customerId?: ID;
  lines: ReturnLine[];
  refundTotal: number;
  kind: ReturnKind;
  refundMethod?: PaymentMethod;
  /** for exchanges: the new bill raised against this return */
  exchangeSaleId?: ID;
  /** amount still owed by customer after an exchange (new bill > return value) */
  balancePayable: number;
  reason: string;
  userId: ID;
  userName: string;
}

/* ── Store configuration ─────────────────────────────────────────── */

export interface Settings {
  storeName: string;
  tagline?: string;
  address: string;
  phone: string;
  email?: string;
  gstin?: string;
  drugLicenseNo?: string;
  pharmacistName?: string;
  pharmacistRegNo?: string;
  currency: string;
  invoicePrefix: string;
  invoiceCounter: number;
  returnPrefix: string;
  returnCounter: number;
  patientPrefix: string;
  patientCounter: number;
  /** days ahead to warn about expiry */
  expiryWarnDays: number;
  expiryCriticalDays: number;
  defaultReorderLevel: number;
  roundOffEnabled: boolean;
  /** prices already include GST (standard for Indian MRP-based retail) */
  pricesIncludeTax: boolean;
  allowNegativeStock: boolean;
  returnWindowDays: number;
  loyaltyPointsPerHundred: number;
  billFooter: string;
}

export interface AuditLog extends BaseRecord {
  userId: ID;
  userName: string;
  action: string;
  entity: string;
  entityId?: ID;
  detail?: string;
}
