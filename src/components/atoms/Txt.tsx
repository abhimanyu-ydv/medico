import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { fontSize, fontWeight } from '../../theme/tokens';

export type TxtVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'label'
  | 'caption'
  | 'mono';

export type TxtTone = 'default' | 'muted' | 'faint' | 'brand' | 'danger' | 'warn' | 'ok' | 'inverse';

const VARIANTS: Record<TxtVariant, TextStyle> = {
  display: { fontSize: fontSize.display, fontWeight: fontWeight.bold, letterSpacing: -0.5 },
  title: { fontSize: fontSize.xxl, fontWeight: fontWeight.bold, letterSpacing: -0.3 },
  heading: { fontSize: fontSize.xl, fontWeight: fontWeight.semibold },
  subheading: { fontSize: fontSize.lg, fontWeight: fontWeight.semibold },
  body: { fontSize: fontSize.md, fontWeight: fontWeight.regular },
  label: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  caption: { fontSize: fontSize.xs, fontWeight: fontWeight.medium },
  mono: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, fontFamily: 'monospace' },
};

export interface TxtProps extends TextProps {
  variant?: TxtVariant;
  tone?: TxtTone;
  bold?: boolean;
  center?: boolean;
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
}

/** The only text primitive in the app — keeps typography consistent everywhere. */
export function Txt({
  variant = 'body',
  tone = 'default',
  bold,
  center,
  style,
  children,
  ...rest
}: TxtProps) {
  const { colors } = useTheme();
  const toneColor: Record<TxtTone, string> = {
    default: colors.text,
    muted: colors.textMuted,
    faint: colors.textFaint,
    brand: colors.brand,
    danger: colors.danger,
    warn: colors.warn,
    ok: colors.ok,
    inverse: colors.textInverse,
  };
  return (
    <Text
      {...rest}
      style={[
        VARIANTS[variant],
        { color: toneColor[tone] },
        bold && { fontWeight: fontWeight.bold },
        center && { textAlign: 'center' },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
