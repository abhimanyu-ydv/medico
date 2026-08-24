import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { Txt } from './Txt';

export type BadgeTone = 'neutral' | 'brand' | 'info' | 'ok' | 'warn' | 'danger';

export function Badge({
  label,
  tone = 'neutral',
  icon,
  style,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const map: Record<BadgeTone, { bg: string; fg: string }> = {
    neutral: { bg: colors.surfaceSunken, fg: colors.textMuted },
    brand: { bg: colors.brandSoft, fg: colors.brandDark },
    info: { bg: colors.accentSoft, fg: colors.accent },
    ok: { bg: colors.okSoft, fg: colors.ok },
    warn: { bg: colors.warnSoft, fg: colors.warn },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
  };
  const c = map[tone];
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          alignSelf: 'flex-start',
          backgroundColor: c.bg,
          borderWidth: 1,
          borderColor: c.fg + '22',
          paddingHorizontal: spacing.sm,
          paddingVertical: 3,
          borderRadius: radius.pill,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={11} color={c.fg} /> : null}
      <Txt variant="caption" bold style={{ color: c.fg }}>
        {label}
      </Txt>
    </View>
  );
}
