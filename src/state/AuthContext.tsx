import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { User } from '../domain/types';
import { can, Capability, clearSession, login as doLogin, restoreSession, saveSession } from '../services/auth';
import { useDb } from './DbContext';

type AuthValue = {
  user: User | null;
  booting: boolean;
  signIn: (username: string, password: string) => { ok: boolean; message?: string };
  signOut: () => void;
  can: (capability: Capability) => boolean;
};

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { db, ready } = useDb();
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    if (!ready) return;
    restoreSession(db)
      .then(setUser)
      .finally(() => setBooting(false));
  }, [db, ready]);

  const signIn = useCallback(
    (username: string, password: string) => {
      const result = doLogin(db, username, password);
      if (result.ok) {
        setUser(result.user);
        void saveSession(result.user.id);
        return { ok: true };
      }
      return { ok: false, message: result.message };
    },
    [db],
  );

  const signOut = useCallback(() => {
    if (user) {
      db.audit.insert({
        userId: user.id,
        userName: user.fullName,
        action: 'logout',
        entity: 'user',
        entityId: user.id,
      });
    }
    setUser(null);
    void clearSession();
  }, [db, user]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      booting,
      signIn,
      signOut,
      can: (capability) => (user ? can(user.role, capability) : false),
    }),
    [user, booting, signIn, signOut],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Throws-free accessor for screens that are only mounted when signed in. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('No signed-in user');
  return user;
}
