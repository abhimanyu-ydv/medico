import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

/**
 * Tiny stack router.
 *
 * A POS is a single-window app with ~12 destinations, so a dependency-free
 * router keeps the bundle small and behaves identically on web, iOS, Android
 * and desktop. Swap for React Navigation later without touching screens —
 * they only call `navigate` / `goBack`.
 */

export type RouteName =
  | 'dashboard'
  | 'billing'
  | 'returns'
  | 'inventory'
  | 'product'
  | 'purchase'
  | 'patients'
  | 'patient'
  | 'sales'
  | 'sale'
  | 'alerts'
  | 'reports'
  | 'users'
  | 'settings';

export type Route = { name: RouteName; params?: Record<string, unknown> };

type NavValue = {
  route: Route;
  stack: Route[];
  navigate: (name: RouteName, params?: Record<string, unknown>) => void;
  /** replace the top of the stack — used for tab-style switches */
  go: (name: RouteName, params?: Record<string, unknown>) => void;
  goBack: () => void;
  canGoBack: boolean;
  reset: () => void;
};

const Ctx = createContext<NavValue | null>(null);
const HOME: Route = { name: 'dashboard' };

export function NavProvider({ children }: { children: React.ReactNode }) {
  const [stack, setStack] = useState<Route[]>([HOME]);

  const navigate = useCallback((name: RouteName, params?: Record<string, unknown>) => {
    setStack((s) => [...s, { name, params }]);
  }, []);

  const go = useCallback((name: RouteName, params?: Record<string, unknown>) => {
    setStack((s) => (s.length <= 1 ? [{ name, params }] : [s[0], { name, params }]));
  }, []);

  const goBack = useCallback(() => {
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);

  const value = useMemo<NavValue>(
    () => ({
      route: stack[stack.length - 1],
      stack,
      navigate,
      go,
      goBack,
      canGoBack: stack.length > 1,
      reset: () => setStack([HOME]),
    }),
    [stack, navigate, go, goBack],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNav(): NavValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useNav must be used inside <NavProvider>');
  return ctx;
}

/** Typed params helper: `const { id } = useParams<{ id: string }>()` */
export function useParams<T extends Record<string, unknown>>(): Partial<T> {
  const { route } = useNav();
  return (route.params ?? {}) as Partial<T>;
}
