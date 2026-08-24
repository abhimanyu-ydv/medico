import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { glow, gradients, radius, shadow, spacing } from '../../theme/tokens';
import { Txt } from '../atoms/Txt';
import { BadgeTone } from '../atoms/Badge';
import { Gradient } from '../atoms/Gradient';
import { Sparkline } from './Chart';

const GRADIENT_FOR: Record<BadgeTone, keyof typeof gradients> = {
  neutral: 'neutral',
  brand: 'brand',
  info: 'accent',
  ok: 'brand',
  warn: 'sunset',
  danger: 'danger',
};

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = 'brand',
  onPress,
  /** percentage change vs the previous comparable period */
  delta,
  /** true when a fall is a good thing (e.g. refunds, expiries) */
  invertDelta,
  trend,
  compact,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: BadgeTone;
  onPress?: () => void;
  delta?: number | null;
  invertDelta?: boolean;
  trend?: number[];
  compact?: boolean;
}) {
  const { colors } = useTheme();
  const [hovered, setHovered] = useState(false);

  const accent = {
    neutral: colors.textMuted,
    brand: colors.brand,
    info: colors.accent,
    ok: colors.ok,
    warn: colors.warn,
    danger: colors.danger,
  }[tone];

  const hasDelta = delta != null && Number.isFinite(delta);
  const rising = (delta ?? 0) >= 0;
  const good = invertDelta ? !rising : rising;
  const lift = hovered && !!onPress;
  const pad = compact ? spacing.md : spacing.lg;

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        {
          flex: 1,
          minWidth: compact ? 150 : 180,
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: lift ? accent : colors.border,
          opacity: pressed && onPress ? 0.94 : 1,
          overflow: 'hidden',
        },
        lift ? glow(accent, 0.28) : shadow.card,
      ]}
    >
      {/* tinted wash that deepens toward the top-right corner */}
      <Gradient
        fill
        direction="diagonal"
        colors={[{ color: accent, opacity: 0.12 }, { color: accent, opacity: 0 }]}
        opacity={lift ? 1 : 0.75}
      />

      <View style={{ padding: pad, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
          <Txt variant="caption" tone="muted" numberOfLines={1} style={{ letterSpacing: 0.6, flex: 1, minWidth: 0 }}>
            {label.toUpperCase()}
          </Txt>
          <Gradient
            name={GRADIENT_FOR[tone]}
            style={[
              {
                width: 36,
                height: 36,
                borderRadius: radius.md,
                alignItems: 'center',
                justifyContent: 'center',
              },
              glow(accent, lift ? 0.45 : 0.28),
            ]}
          >
            <Ionicons name={icon} size={18} color="#FFFFFF" />
          </Gradient>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, flexWrap: 'wrap' }}>
          <Txt variant={compact ? 'heading' : 'title'} numberOfLines={1}>
            {value}
          </Txt>
          {hasDelta ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 2,
                backgroundColor: good ? colors.okSoft : colors.dangerSoft,
                paddingHorizontal: spacing.sm,
                paddingVertical: 3,
                borderRadius: radius.pill,
              }}
            >
              <Ionicons name={rising ? 'arrow-up' : 'arrow-down'} size={10} color={good ? colors.ok : colors.danger} />
              <Txt variant="caption" bold style={{ color: good ? colors.ok : colors.danger }}>
                {Math.abs(delta!).toFixed(0)}%
              </Txt>
            </View>
          ) : null}
        </View>

        {sub ? (
          <Txt variant="caption" tone="faint" numberOfLines={1}>
            {sub}
          </Txt>
        ) : null}
      </View>

      {trend && trend.length > 1 ? (
        <View style={{ marginTop: -spacing.xs }}>
          <Sparkline values={trend} color={accent} height={40} />
        </View>
      ) : null}
    </Pressable>
  );
}
