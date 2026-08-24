import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { glow, gradients, radius, shadow, spacing } from '../../theme/tokens';
import { Gradient } from './Gradient';
import { Txt } from './Txt';

export type BtnKind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline';
export type BtnSize = 'sm' | 'md' | 'lg';

export interface BtnProps {
  title?: string;
  onPress?: () => void;
  kind?: BtnKind;
  size?: BtnSize;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const SIZES: Record<BtnSize, { py: number; px: number; font: 'label' | 'body'; icon: number }> = {
  sm: { py: spacing.xs + 3, px: spacing.md, font: 'label', icon: 14 },
  md: { py: spacing.sm + 3, px: spacing.lg, font: 'body', icon: 17 },
  lg: { py: spacing.md + 3, px: spacing.xl, font: 'body', icon: 20 },
};

/** Kinds painted with a gradient instead of a flat fill. */
const GRADIENT_KIND: Partial<Record<BtnKind, keyof typeof gradients>> = {
  primary: 'brand',
  success: 'brand',
  danger: 'danger',
};

export function Btn({
  title,
  onPress,
  kind = 'primary',
  size = 'md',
  icon,
  iconRight,
  disabled,
  loading,
  full,
  style,
  testID,
}: BtnProps) {
  const { colors } = useTheme();
  const [hovered, setHovered] = useState(false);
  const s = SIZES[size];

  const skins: Record<BtnKind, { bg: string; fg: string; border: string }> = {
    primary: { bg: colors.brand, fg: '#FFFFFF', border: 'transparent' },
    secondary: { bg: hovered ? colors.surfaceHover : colors.surfaceSunken, fg: colors.text, border: colors.border },
    ghost: { bg: hovered ? colors.surfaceSunken : 'transparent', fg: colors.textMuted, border: 'transparent' },
    danger: { bg: colors.danger, fg: '#FFFFFF', border: 'transparent' },
    success: { bg: colors.ok, fg: '#FFFFFF', border: 'transparent' },
    outline: { bg: hovered ? colors.brandSoft : 'transparent', fg: colors.brand, border: colors.brand },
  };
  const skin = skins[kind];
  const off = disabled || loading;
  const gradientName = GRADIENT_KIND[kind];
  const lifts = !!gradientName && !off;

  const content = (
    <>
      {loading ? (
        <ActivityIndicator size="small" color={skin.fg} />
      ) : icon ? (
        <Ionicons name={icon} size={s.icon} color={skin.fg} />
      ) : null}
      {title ? (
        <Txt variant={s.font} style={{ color: skin.fg }} bold>
          {title}
        </Txt>
      ) : null}
      {iconRight && !loading ? <Ionicons name={iconRight} size={s.icon} color={skin.fg} /> : null}
    </>
  );

  return (
    <Pressable
      testID={testID}
      onPress={off ? undefined : onPress}
      disabled={off}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        {
          borderRadius: radius.md,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: skin.border,
          backgroundColor: gradientName ? 'transparent' : skin.bg,
          opacity: off ? 0.5 : pressed ? 0.88 : 1,
          alignSelf: full ? 'stretch' : 'flex-start',
          transform: [{ scale: pressed && !off ? 0.98 : 1 }],
        },
        lifts && (hovered ? glow(kind === 'danger' ? colors.danger : colors.brand, 0.45) : shadow.xs),
        full && { flex: undefined, width: '100%' },
        style,
      ]}
    >
      {gradientName ? <Gradient fill name={gradientName} direction="horizontal" /> : null}
      {/* subtle darkening veil on hover so gradient buttons still react */}
      {gradientName && hovered && !off ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.10)' }} />
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          paddingVertical: s.py,
          paddingHorizontal: s.px,
        }}
      >
        {content}
      </View>
    </Pressable>
  );
}

/** Square icon-only button — used in table rows and toolbars. */
export function IconBtn({
  icon,
  onPress,
  tone = 'muted',
  size = 18,
  disabled,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  tone?: 'muted' | 'brand' | 'danger' | 'warn';
  size?: number;
  disabled?: boolean;
  label?: string;
}) {
  const { colors } = useTheme();
  const map = {
    muted: colors.textMuted,
    brand: colors.brand,
    danger: colors.danger,
    warn: colors.warn,
  };
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={disabled ? undefined : onPress}
      style={({ pressed, hovered }: any) => ({
        padding: spacing.sm,
        borderRadius: radius.md,
        backgroundColor: pressed || hovered ? colors.surfaceSunken : 'transparent',
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <View>
        <Ionicons name={icon} size={size} color={map[tone]} />
      </View>
    </Pressable>
  );
}
