import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fontSize, radius, spacing } from '../../theme/tokens';

/** Quantity control used in the cart, returns screen and stock adjustments. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99999,
  size = 'md',
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md';
}) {
  const { colors } = useTheme();
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  const dim = size === 'sm' ? 26 : 32;

  const Step = ({ icon, delta }: { icon: keyof typeof Ionicons.glyphMap; delta: number }) => {
    const disabled = delta < 0 ? value <= min : value >= max;
    return (
      <Pressable
        onPress={() => !disabled && onChange(clamp(value + delta))}
        style={({ pressed }) => ({
          width: dim,
          height: dim,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
          opacity: disabled ? 0.35 : 1,
        })}
      >
        <Ionicons name={icon} size={size === 'sm' ? 14 : 16} color={colors.text} />
      </Pressable>
    );
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        overflow: 'hidden',
      }}
    >
      <Step icon="remove" delta={-1} />
      <TextInput
        value={String(value)}
        onChangeText={(t) => {
          const n = parseInt(t.replace(/[^0-9]/g, ''), 10);
          onChange(clamp(Number.isNaN(n) ? min : n));
        }}
        keyboardType="number-pad"
        selectTextOnFocus
        style={[
          {
            width: size === 'sm' ? 36 : 46,
            textAlign: 'center',
            color: colors.text,
            fontSize: size === 'sm' ? fontSize.sm : fontSize.md,
            fontWeight: '600',
            paddingVertical: spacing.xs,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderColor: colors.border,
          },
          { outlineStyle: 'none' } as any,
        ]}
      />
      <Step icon="add" delta={1} />
    </View>
  );
}
