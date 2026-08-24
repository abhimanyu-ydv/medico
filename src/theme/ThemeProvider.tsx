import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { breakpoint, Colors, ColorScheme, darkColors, lightColors, spacing } from './tokens';

const KEY = 'medico.theme';

type ThemeValue = {
  colors: Colors;
  scheme: ColorScheme;
  setScheme: (s: ColorScheme) => void;
  toggle: () => void;
  /** Layout helpers so components never re-measure the window themselves. */
  width: number;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean;
  /** page gutter that tracks the breakpoint */
  gutter: number;
};

const ThemeCtx = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [scheme, setSchemeState] = useState<ColorScheme>('light');
  const { width } = useWindowDimensions();

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === 'light' || v === 'dark') setSchemeState(v);
    });
  }, []);

  const setScheme = useCallback((s: ColorScheme) => {
    setSchemeState(s);
    AsyncStorage.setItem(KEY, s).catch(() => {});
  }, []);

  const value = useMemo<ThemeValue>(
    () => ({
      colors: scheme === 'dark' ? darkColors : lightColors,
      scheme,
      setScheme,
      toggle: () => setScheme(scheme === 'dark' ? 'light' : 'dark'),
      width,
      isPhone: width < breakpoint.tablet,
      isTablet: width >= breakpoint.tablet && width < breakpoint.desktop,
      isDesktop: width >= breakpoint.desktop,
      isWide: width >= breakpoint.wide,
      gutter: width < breakpoint.tablet ? spacing.md : width < breakpoint.desktop ? spacing.lg : spacing.xl,
    }),
    [scheme, setScheme, width],
  );

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
