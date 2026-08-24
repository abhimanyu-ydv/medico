import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Persistence adapter.
 *
 * Everything above this file talks to `StorageAdapter` only, so swapping the
 * local store for expo-sqlite, WatermelonDB, or a REST/Supabase backend is a
 * single-file change — no screen or repository is aware of the difference.
 */
export interface StorageAdapter {
  read<T>(key: string): Promise<T | null>;
  write<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

const NAMESPACE = 'medico:v1:';

export const asyncStorageAdapter: StorageAdapter = {
  async read<T>(key: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(NAMESPACE + key);
    if (raw == null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      // Corrupt payload should never take the whole app down at the counter.
      console.warn(`[storage] corrupt record for "${key}" — ignoring`);
      return null;
    }
  },

  async write<T>(key: string, value: T): Promise<void> {
    await AsyncStorage.setItem(NAMESPACE + key, JSON.stringify(value));
  },

  async remove(key: string): Promise<void> {
    await AsyncStorage.removeItem(NAMESPACE + key);
  },

  async keys(): Promise<string[]> {
    const all = await AsyncStorage.getAllKeys();
    return all.filter((k) => k.startsWith(NAMESPACE)).map((k) => k.slice(NAMESPACE.length));
  },
};

/** Batches rapid writes so a 20-line bill doesn't hit storage 20 times. */
export function createWriteQueue(adapter: StorageAdapter, delayMs = 120) {
  const pending = new Map<string, unknown>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inflight: Promise<void> = Promise.resolve();

  const flush = async () => {
    timer = null;
    const entries = Array.from(pending.entries());
    pending.clear();
    for (const [key, value] of entries) {
      try {
        await adapter.write(key, value);
      } catch (e) {
        console.error(`[storage] failed writing "${key}"`, e);
      }
    }
  };

  return {
    enqueue(key: string, value: unknown) {
      pending.set(key, value);
      if (!timer) {
        timer = setTimeout(() => {
          inflight = flush();
        }, delayMs);
      }
    },
    /** Await this before navigating away from a critical action (e.g. bill save). */
    async settle() {
      if (timer) {
        clearTimeout(timer);
        inflight = flush();
      }
      await inflight;
    },
  };
}
