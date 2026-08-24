import {
  AuditLog,
  Batch,
  Customer,
  Product,
  Purchase,
  Sale,
  SaleReturn,
  Settings,
  StockMovement,
  Supplier,
  User,
} from '../domain/types';
import { nowISO } from '../utils/dates';
import { hashPassword, makeSalt } from '../utils/crypto';
import { Collection } from './collection';
import { asyncStorageAdapter, StorageAdapter } from './storage';
import { DEFAULT_SETTINGS } from '../domain/defaults';
import { seedCatalogue, seedStock } from './seed';
import { seedHistory } from './seedHistory';

const SETTINGS_KEY = 'settings';
const META_KEY = 'meta';

type Meta = { seededAt?: string; historySeededAt?: string; schemaVersion: number };

export class Database {
  users: Collection<User>;
  products: Collection<Product>;
  batches: Collection<Batch>;
  customers: Collection<Customer>;
  suppliers: Collection<Supplier>;
  sales: Collection<Sale>;
  returns: Collection<SaleReturn>;
  purchases: Collection<Purchase>;
  movements: Collection<StockMovement>;
  audit: Collection<AuditLog>;

  settings: Settings = DEFAULT_SETTINGS;
  ready = false;

  private listeners = new Set<() => void>();

  constructor(private adapter: StorageAdapter = asyncStorageAdapter) {
    const bump = () => this.emit();
    this.users = new Collection<User>('users', adapter, bump, 'usr');
    this.products = new Collection<Product>('products', adapter, bump, 'prd');
    this.batches = new Collection<Batch>('batches', adapter, bump, 'bat');
    this.customers = new Collection<Customer>('customers', adapter, bump, 'cus');
    this.suppliers = new Collection<Supplier>('suppliers', adapter, bump, 'sup');
    this.sales = new Collection<Sale>('sales', adapter, bump, 'sal');
    this.returns = new Collection<SaleReturn>('returns', adapter, bump, 'ret');
    this.purchases = new Collection<Purchase>('purchases', adapter, bump, 'pur');
    this.movements = new Collection<StockMovement>('movements', adapter, bump, 'mov');
    this.audit = new Collection<AuditLog>('audit', adapter, bump, 'aud');
  }

  /* ── change notification (drives React re-renders) ─────────────── */

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  /* ── lifecycle ─────────────────────────────────────────────────── */

  async init(): Promise<void> {
    await Promise.all([
      this.users.load(),
      this.products.load(),
      this.batches.load(),
      this.customers.load(),
      this.suppliers.load(),
      this.sales.load(),
      this.returns.load(),
      this.purchases.load(),
      this.movements.load(),
      this.audit.load(),
    ]);

    const stored = await this.adapter.read<Settings>(SETTINGS_KEY);
    this.settings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };

    const meta = (await this.adapter.read<Meta>(META_KEY)) ?? { schemaVersion: 1 };
    if (!meta.seededAt) {
      await this.seed();
      await this.adapter.write<Meta>(META_KEY, { schemaVersion: 1, seededAt: nowISO(), historySeededAt: nowISO() });
    } else if (!meta.historySeededAt && this.sales.count() === 0) {
      // upgrade path for installs created before demo history existed
      seedHistory(this);
      await this.flushAll();
      await this.adapter.write<Meta>(META_KEY, { ...meta, historySeededAt: nowISO() });
    }

    this.ready = true;
    this.emit();
  }

  async saveSettings(patch: Partial<Settings>): Promise<Settings> {
    this.settings = { ...this.settings, ...patch };
    await this.adapter.write(SETTINGS_KEY, this.settings);
    this.emit();
    return this.settings;
  }

  /** Reserve the next document number and persist the counter atomically. */
  nextNumber(kind: 'invoice' | 'return' | 'patient'): { prefix: string; value: number } {
    const map = {
      invoice: ['invoicePrefix', 'invoiceCounter'],
      return: ['returnPrefix', 'returnCounter'],
      patient: ['patientPrefix', 'patientCounter'],
    } as const;
    const [prefixKey, counterKey] = map[kind];
    const value = (this.settings[counterKey] as number) + 1;
    this.settings = { ...this.settings, [counterKey]: value };
    void this.adapter.write(SETTINGS_KEY, this.settings);
    return { prefix: this.settings[prefixKey] as string, value };
  }

  /** Wait for every queued write — used after billing and before backup/export. */
  async flushAll(): Promise<void> {
    await Promise.all([
      this.users.flush(),
      this.products.flush(),
      this.batches.flush(),
      this.customers.flush(),
      this.suppliers.flush(),
      this.sales.flush(),
      this.returns.flush(),
      this.purchases.flush(),
      this.movements.flush(),
      this.audit.flush(),
    ]);
  }

  /* ── first-run data ────────────────────────────────────────────── */

  private async seed(): Promise<void> {
    if (this.users.count() === 0) {
      const salt = makeSalt();
      this.users.insert({
        username: 'admin',
        fullName: 'Store Owner',
        role: 'admin',
        salt,
        passwordHash: hashPassword('admin123', salt),
        active: true,
        failedAttempts: 0,
      });
      const salt2 = makeSalt();
      this.users.insert({
        username: 'pharmacist',
        fullName: 'Duty Pharmacist',
        role: 'pharmacist',
        salt: salt2,
        passwordHash: hashPassword('pharma123', salt2),
        regNo: 'PH-2024-00918',
        active: true,
        failedAttempts: 0,
      });
    }

    if (this.products.count() === 0) {
      const products = this.products.insertMany(seedCatalogue());
      this.batches.insertMany(seedStock(products));
    }

    if (this.sales.count() === 0) {
      // 90 days of believable trading so every screen has real content on day one
      seedHistory(this);
    }

    if (this.suppliers.count() === 0) {
      this.suppliers.insertMany([
        { name: 'Medlife Distributors', phone: '9876543210', gstin: '27AABCM1234K1Z5', outstanding: 0 },
        { name: 'Sanjivani Pharma Agency', phone: '9822011223', gstin: '27AACSP9911L1Z2', outstanding: 0 },
        { name: 'Apex Surgicals & General', phone: '9811223344', outstanding: 0 },
      ]);
    }

    await this.flushAll();
  }

  /** Full JSON backup — the file a store owner can email to themselves. */
  exportAll() {
    return {
      exportedAt: nowISO(),
      schemaVersion: 1,
      settings: this.settings,
      users: this.users.all(),
      products: this.products.all(),
      batches: this.batches.all(),
      customers: this.customers.all(),
      suppliers: this.suppliers.all(),
      sales: this.sales.all(),
      returns: this.returns.all(),
      purchases: this.purchases.all(),
      movements: this.movements.all(),
    };
  }

  async importAll(dump: ReturnType<Database['exportAll']>): Promise<void> {
    if (!dump || dump.schemaVersion !== 1) throw new Error('Unsupported backup file');
    this.products.replaceAll([...dump.products]);
    this.batches.replaceAll([...dump.batches]);
    this.customers.replaceAll([...dump.customers]);
    this.suppliers.replaceAll([...dump.suppliers]);
    this.sales.replaceAll([...dump.sales]);
    this.returns.replaceAll([...dump.returns]);
    this.purchases.replaceAll([...dump.purchases]);
    this.movements.replaceAll([...dump.movements]);
    if (dump.users?.length) this.users.replaceAll([...dump.users]);
    await this.saveSettings(dump.settings);
    await this.flushAll();
  }
}

export const db = new Database();
