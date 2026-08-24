import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, shadow, spacing } from '../../theme/tokens';
import { Txt } from '../atoms/Txt';

type ToastKind = 'success' | 'error' | 'info' | 'warn';
type ToastItem = { id: number; kind: ToastKind; message: string };

type ToastApi = {
  show: (message: string, kind?: ToastKind) => void;
  success: (m: string) => void;
  error: (m: string) => void;
  info: (m: string) => void;
  warn: (m: string) => void;
};

const Ctx = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const show = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = ++seq.current;
    setItems((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3400);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (m) => show(m, 'success'),
      error: (m) => show(m, 'error'),
      info: (m) => show(m, 'info'),
      warn: (m) => show(m, 'warn'),
    }),
    [show],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <ToastStack items={items} />
    </Ctx.Provider>
  );
}

function ToastStack({ items }: { items: ToastItem[] }) {
  const { colors, isPhone } = useTheme();
  if (!items.length) return null;

  const skin: Record<ToastKind, { bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
    success: { bg: colors.ok, icon: 'checkmark-circle' },
    error: { bg: colors.danger, icon: 'alert-circle' },
    warn: { bg: colors.warn, icon: 'warning' },
    info: { bg: colors.accent, icon: 'information-circle' },
  };

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        bottom: spacing.xl,
        right: isPhone ? spacing.lg : spacing.xl,
        left: isPhone ? spacing.lg : undefined,
        gap: spacing.sm,
        alignItems: isPhone ? 'stretch' : 'flex-end',
      }}
    >
      {items.map((t) => (
        <Animated.View
          key={t.id}
          style={[
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              backgroundColor: skin[t.kind].bg,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
              borderRadius: radius.md,
              maxWidth: 440,
            },
            shadow.raised,
          ]}
        >
          <Ionicons name={skin[t.kind].icon} size={18} color="#fff" />
          <Txt variant="label" style={{ color: '#fff', flexShrink: 1 }}>
            {t.message}
          </Txt>
        </Animated.View>
      ))}
    </View>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
