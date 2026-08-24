import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { Txt } from '../components/atoms/Txt';
import { Divider } from '../components/atoms/Card';
import { Touchable } from '../components/atoms/Interactive';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { useNav } from '../state/NavContext';
import { num } from '../utils/format';

/** Ticks once a minute — the counter clock, not a stopwatch. */
function useClock(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/**
 * Slim status bar closing the desktop/tablet frame: where data lives, what the
 * store holds, what needs attention, and who is on the counter.
 */
export function AppFooter({ alertCount }: { alertCount: number }) {
  const { colors, isTablet } = useTheme();
  const { db, version } = useDb();
  const { user } = useAuth();
  const nav = useNav();
  const time = useClock();

  const products = React.useMemo(() => db.products.count(), [db, version]);
  const units = React.useMemo(
    () => db.batches.all().reduce((s, b) => s + b.qty, 0),
    [db, version],
  );

  const Chip = ({
    icon,
    label,
    tone = 'muted',
    onPress,
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    tone?: 'muted' | 'danger';
    onPress?: () => void;
  }) => {
    const fg = tone === 'danger' ? colors.danger : colors.textMuted;
    return (
      <Touchable
        onPress={onPress}
        accessibilityLabel={label}
        pressScale={0.96}
        style={({ hovered }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.xs + 2,
          paddingVertical: spacing.xs,
          paddingHorizontal: spacing.sm,
          borderRadius: radius.sm,
          backgroundColor: hovered && onPress
            ? tone === 'danger'
              ? colors.dangerSoft
              : colors.surfaceSunken
            : 'transparent',
        })}
      >
        <Ionicons name={icon} size={13} color={fg} />
        <Txt variant="caption" style={{ color: fg }} numberOfLines={1}>
          {label}
        </Txt>
      </Touchable>
    );
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.xs,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      {/* data lives on the device — worth stating plainly in a POS */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ok }} />
        <Txt variant="caption" tone="faint" numberOfLines={1}>
          Saved on this device
        </Txt>
      </View>

      <Divider vertical style={{ height: 14, marginHorizontal: spacing.xs }} />

      <Chip icon="cube-outline" label={`${num(products)} products`} onPress={() => nav.go('inventory')} />
      {!isTablet ? <Chip icon="layers-outline" label={`${num(units)} units on shelf`} /> : null}
      {alertCount ? (
        <Chip
          icon="alert-circle-outline"
          tone="danger"
          label={`${alertCount} need attention`}
          onPress={() => nav.go('alerts')}
        />
      ) : null}

      <View style={{ flex: 1, minWidth: 0 }} />

      <Txt variant="caption" tone="faint" numberOfLines={1}>
        ⌘K jump
      </Txt>
      <Divider vertical style={{ height: 14, marginHorizontal: spacing.xs }} />

      <Txt variant="caption" tone="faint" numberOfLines={1}>
        {user?.fullName} · {user?.role}
      </Txt>
      <Divider vertical style={{ height: 14, marginHorizontal: spacing.xs }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 }}>
        <Ionicons name="time-outline" size={13} color={colors.textFaint} />
        <Txt variant="caption" tone="faint">
          {time}
        </Txt>
      </View>
    </View>
  );
}
