import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { db as database, Database } from '../db/database';

type DbValue = {
  db: Database;
  ready: boolean;
  /** bumps on every write so consuming screens re-render */
  version: number;
  error: string | null;
};

const Ctx = createContext<DbValue | null>(null);

export function DbProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const unsubscribe = database.subscribe(() => {
      if (alive) setVersion((v) => v + 1);
    });
    database
      .init()
      .then(() => alive && setReady(true))
      .catch((e) => alive && setError(e?.message ?? 'Could not open the local database'));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo<DbValue>(() => ({ db: database, ready, version, error }), [ready, version, error]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDb(): DbValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDb must be used inside <DbProvider>');
  return ctx;
}

/** Convenience: `const settings = useSettings()` */
export function useSettings() {
  const { db, version } = useDb();
  return useMemo(() => db.settings, [db, version]);
}
