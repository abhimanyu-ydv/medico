import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { Txt } from './Txt';
import { BadgeTone } from './Badge';

/** Compact filter / action pill used on inventory, billing and reports. */
export function Chip({
  label,
  active,
  onPress,
  count,
  tone = 'brand',
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  count?: number;
  tone?: BadgeTone;
}) {
  const { colors } = useTheme();
  const accent = {
    neutral: colors.textMuted,
    brand: colors.brand,
    info: colors.accent,
    ok: colors.ok,
    warn: colors.warn,
    danger: colors.danger,
  }[tone];
  const soft = {
    neutral: colors.surfaceSunken,
    brand: colors.brandSoft,
    info: colors.accentSoft,
    ok: colors.okSoft,
    warn: colors.warnSoft,
    danger: colors.dangerSoft,
  }[tone];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed, hovered }: any) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingVertical: 7,
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: active ? accent : colors.border,
        backgroundColor: active ? soft : hovered || pressed ? colors.surfaceHover : colors.surface,
      })}
    >
      <Txt variant="label" style={{ color: active ? accent : colors.textMuted }}>
        {label}
      </Txt>
      {count != null ? (
        <View
          style={{
            minWidth: 18,
            paddingHorizontal: 5,
            height: 18,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: active ? accent : colors.surfaceSunken,
          }}
        >
          <Txt variant="caption" bold style={{ color: active ? '#fff' : colors.textMuted, fontSize: 10 }}>
            {count > 99 ? '99+' : count}
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}
