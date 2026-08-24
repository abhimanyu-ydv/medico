import { BaseRecord, ID } from '../domain/types';
import { nowISO } from '../utils/dates';
import { uid } from '../utils/id';
import { createWriteQueue, StorageAdapter } from './storage';

export type Unsaved<T extends BaseRecord> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> &
  Partial<Pick<T, 'id' | 'createdAt' | 'updatedAt'>>;

/**
 * In-memory collection with write-through persistence and an id index.
 *
 * Reads are synchronous (the UI never waits on storage while billing);
 * writes are queued and flushed in the background.
 */
export class Collection<T extends BaseRecord> {
  private items: T[] = [];
  private index = new Map<ID, T>();
  private queue: ReturnType<typeof createWriteQueue>;

  constructor(
    public readonly name: string,
    private adapter: StorageAdapter,
    private onChange: (collection: string) => void,
    private idPrefix = 'rec',
  ) {
    this.queue = createWriteQueue(adapter);
  }

  async load(): Promise<void> {
    const data = (await this.adapter.read<T[]>(this.name)) ?? [];
    this.items = data;
    this.index = new Map(data.map((d) => [d.id, d]));
  }

  private persist() {
    this.queue.enqueue(this.name, this.items);
    this.onChange(this.name);
  }

  /** Force pending writes to disk — call after money-critical operations. */
  flush(): Promise<void> {
    return this.queue.settle();
  }

  all(): readonly T[] {
    return this.items;
  }

  byId(id?: ID | null): T | undefined {
    return id ? this.index.get(id) : undefined;
  }

  find(predicate: (item: T) => boolean): T[] {
    return this.items.filter(predicate);
  }

  first(predicate: (item: T) => boolean): T | undefined {
    return this.items.find(predicate);
  }

  count(predicate?: (item: T) => boolean): number {
    return predicate ? this.items.reduce((n, i) => n + (predicate(i) ? 1 : 0), 0) : this.items.length;
  }

  insert(data: Unsaved<T>): T {
    const ts = nowISO();
    const record = {
      ...(data as object),
      id: data.id ?? uid(this.idPrefix),
      createdAt: data.createdAt ?? ts,
      updatedAt: ts,
    } as T;
    this.items = [...this.items, record];
    this.index.set(record.id, record);
    this.persist();
    return record;
  }

  insertMany(rows: Unsaved<T>[]): T[] {
    const ts = nowISO();
    const created = rows.map(
      (data) =>
        ({
          ...(data as object),
          id: data.id ?? uid(this.idPrefix),
          createdAt: data.createdAt ?? ts,
          updatedAt: ts,
        }) as T,
    );
    this.items = [...this.items, ...created];
    created.forEach((r) => this.index.set(r.id, r));
    this.persist();
    return created;
  }

  update(id: ID, patch: Partial<Omit<T, 'id' | 'createdAt'>>): T | undefined {
    const existing = this.index.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...patch, updatedAt: nowISO() } as T;
    this.items = this.items.map((i) => (i.id === id ? updated : i));
    this.index.set(id, updated);
    this.persist();
    return updated;
  }

  /** Apply a patch function — safer than read-modify-write from the caller. */
  mutate(id: ID, fn: (item: T) => Partial<T>): T | undefined {
    const existing = this.index.get(id);
    if (!existing) return undefined;
    return this.update(id, fn(existing) as Partial<Omit<T, 'id' | 'createdAt'>>);
  }

  remove(id: ID): boolean {
    if (!this.index.has(id)) return false;
    this.items = this.items.filter((i) => i.id !== id);
    this.index.delete(id);
    this.persist();
    return true;
  }

  replaceAll(rows: T[]): void {
    this.items = rows;
    this.index = new Map(rows.map((r) => [r.id, r]));
    this.persist();
  }

  clear(): void {
    this.replaceAll([]);
  }
}
