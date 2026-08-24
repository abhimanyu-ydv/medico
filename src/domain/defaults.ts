import { Option } from '../components/atoms/Select';
import {
  PaymentMethod,
  ProductCategory,
  ProductForm,
  Role,
  ScheduleType,
  Settings,
} from './types';

export const DEFAULT_SETTINGS: Settings = {
  storeName: 'Medico Pharmacy',
  tagline: 'Your neighbourhood chemist',
  address: 'Shop 4, Green Plaza, MG Road, Pune 411001',
  phone: '020-4000 1234',
  email: 'care@medicopharmacy.in',
  gstin: '27AAACM1234C1ZV',
  drugLicenseNo: 'MH-PN1-20B-441122 / 21B-441123',
  pharmacistName: 'Duty Pharmacist',
  pharmacistRegNo: 'PH-2024-00918',
  currency: '₹',
  invoicePrefix: 'INV-',
  invoiceCounter: 0,
  returnPrefix: 'RTN-',
  returnCounter: 0,
  patientPrefix: 'PT-',
  patientCounter: 0,
  expiryWarnDays: 90,
  expiryCriticalDays: 30,
  defaultReorderLevel: 10,
  roundOffEnabled: true,
  pricesIncludeTax: true,
  allowNegativeStock: false,
  returnWindowDays: 30,
  loyaltyPointsPerHundred: 1,
  billFooter: 'Get well soon! Medicines once sold are returnable within 30 days with the bill.',
};

export const FORM_OPTIONS: Option<ProductForm>[] = [
  { value: 'tablet', label: 'Tablet', hint: 'Strip / blister' },
  { value: 'capsule', label: 'Capsule' },
  { value: 'syrup', label: 'Syrup', hint: 'Bottle in ml' },
  { value: 'suspension', label: 'Suspension' },
  { value: 'injection', label: 'Injection', hint: 'Vial / ampoule' },
  { value: 'tube', label: 'Tube' },
  { value: 'cream', label: 'Cream' },
  { value: 'ointment', label: 'Ointment' },
  { value: 'gel', label: 'Gel' },
  { value: 'drops', label: 'Drops', hint: 'Eye / ear / nasal' },
  { value: 'spray', label: 'Spray' },
  { value: 'inhaler', label: 'Inhaler' },
  { value: 'sachet', label: 'Sachet' },
  { value: 'powder', label: 'Powder' },
  { value: 'lotion', label: 'Lotion' },
  { value: 'soap', label: 'Soap / bar' },
  { value: 'device', label: 'Device' },
  { value: 'kit', label: 'Kit' },
  { value: 'other', label: 'Other' },
];

export const CATEGORY_OPTIONS: Option<ProductCategory>[] = [
  { value: 'medicine', label: 'Medicine' },
  { value: 'supplement', label: 'Supplement / Nutrition' },
  { value: 'ayurvedic', label: 'Ayurvedic / Herbal' },
  { value: 'personal-care', label: 'Personal care' },
  { value: 'baby-care', label: 'Baby care' },
  { value: 'feminine-care', label: 'Feminine care' },
  { value: 'surgical', label: 'Surgical / Dressing' },
  { value: 'device', label: 'Devices & Monitors' },
  { value: 'general', label: 'General store' },
];

export const SCHEDULE_OPTIONS: Option<ScheduleType>[] = [
  { value: 'OTC', label: 'OTC — over the counter' },
  { value: 'H', label: 'Schedule H', hint: 'Prescription required' },
  { value: 'H1', label: 'Schedule H1', hint: 'Prescription + register entry' },
  { value: 'X', label: 'Schedule X', hint: 'Narcotic — strict records' },
  { value: 'NA', label: 'Not applicable' },
];

export const GST_OPTIONS: Option<string>[] = [
  { value: '0', label: '0% — exempt (life-saving)' },
  { value: '5', label: '5% — most medicines' },
  { value: '12', label: '12% — general formulations' },
  { value: '18', label: '18% — personal care / devices' },
];

export const PAYMENT_OPTIONS: {
  value: PaymentMethod;
  label: string;
  icon: string;
  needsRef?: boolean;
}[] = [
  { value: 'cash', label: 'Cash', icon: 'cash-outline' },
  { value: 'upi', label: 'UPI', icon: 'qr-code-outline', needsRef: true },
  { value: 'card', label: 'Card', icon: 'card-outline', needsRef: true },
  { value: 'wallet', label: 'Wallet', icon: 'wallet-outline', needsRef: true },
  { value: 'netbanking', label: 'Net banking', icon: 'globe-outline', needsRef: true },
  { value: 'cheque', label: 'Cheque', icon: 'document-text-outline', needsRef: true },
  { value: 'credit', label: 'Credit (khata)', icon: 'time-outline' },
];

export const ROLE_OPTIONS: Option<Role>[] = [
  { value: 'admin', label: 'Admin', hint: 'Full access incl. users, pricing, reports' },
  { value: 'pharmacist', label: 'Pharmacist', hint: 'Billing, stock, purchases, returns' },
  { value: 'cashier', label: 'Cashier', hint: 'Billing and patient lookup only' },
];

export const RETURN_REASONS: Option<string>[] = [
  { value: 'wrong-medicine', label: 'Wrong medicine dispensed' },
  { value: 'doctor-changed', label: 'Doctor changed prescription' },
  { value: 'side-effect', label: 'Side effect / reaction' },
  { value: 'damaged', label: 'Damaged or torn strip' },
  { value: 'near-expiry', label: 'Near expiry noticed by customer' },
  { value: 'excess-quantity', label: 'Bought excess quantity' },
  { value: 'price-issue', label: 'Billing / price correction' },
  { value: 'other', label: 'Other' },
];

/** Route permissions by role — enforced by the navigation shell. */
export const ROLE_ROUTES: Record<Role, string[] | '*'> = {
  admin: '*',
  pharmacist: [
    'dashboard',
    'billing',
    'returns',
    'inventory',
    'product',
    'purchase',
    'patients',
    'patient',
    'alerts',
    'sales',
    'sale',
    'reports',
  ],
  cashier: ['dashboard', 'billing', 'patients', 'patient', 'sales', 'sale', 'alerts'],
};
