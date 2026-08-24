import React, { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, shadow, spacing, tint } from '../../theme/tokens';
import { Txt } from './Txt';

export type CardTone = 'neutral' | 'brand' | 'info' | 'ok' | 'warn' | 'danger';

export interface CardProps {
  children?: React.ReactNode;
  title?: string;
  subtitle?: string;
  /** small glyph rendered in a tinted tile beside the title */
  icon?: keyof typeof Ionicons.glyphMap;
  right?: React.ReactNode;
  padded?: boolean;
  flat?: boolean;
  /** paints a coloured rail down the left edge and tints the header */
  accent?: CardTone;
  /** lifts on hover — set when the whole card is clickable */
  onPress?: () => void;
  /** clip children to the rounded bounds; off by default so dropdowns escape */
  clip?: boolean;
  style?: StyleProp<ViewStyle>;
}

const TONE_KEY: Record<CardTone, keyof typeof tint> = {
  neutral: 'neutral',
  brand: 'brand',
  info: 'info',
  ok: 'ok',
  warn: 'warn',
  danger: 'danger',
};

export function Card({
  children,
  title,
  subtitle,
  icon,
  right,
  padded = true,
  flat,
  accent,
  onPress,
  clip,
  style,
}: CardProps) {
  const { colors } = useTheme();
  const [hovered, setHovered] = useState(false);

  const accentColor = accent
    ? { neutral: colors.textMuted, brand: colors.brand, info: colors.accent, ok: colors.ok, warn: colors.warn, danger: colors.danger }[accent]
    : undefined;

  const header =
    title || right || icon ? (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderBottomWidth: children ? 1 : 0,
          borderBottomColor: colors.borderSoft,
          gap: spacing.md,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexShrink: 1, flex: 1, minWidth: 0 }}>
          {icon ? (
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: radius.sm,
                backgroundColor: accent ? tint[TONE_KEY[accent]] : colors.surfaceSunken,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={icon} size={16} color={accentColor ?? colors.textMuted} />
            </View>
          ) : null}
          <View style={{ flexShrink: 1, flex: 1, minWidth: 0 }}>
            {title ? <Txt variant="subheading">{title}</Txt> : null}
            {subtitle ? (
              <Txt variant="caption" tone="muted" style={{ marginTop: 2 }}>
                {subtitle}
              </Txt>
            ) : null}
          </View>
        </View>
        {right}
      </View>
    ) : null;

  const body = (
    <>
      {accentColor ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: 3,
            backgroundColor: accentColor,
            borderTopLeftRadius: radius.lg,
            borderBottomLeftRadius: radius.lg,
          }}
        />
      ) : null}
      {header}
      {children ? <View style={padded ? { padding: spacing.lg } : undefined}>{children}</View> : null}
    </>
  );

  const skin: StyleProp<ViewStyle> = [
    {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: hovered && onPress ? colors.borderStrong : colors.border,
      // never clip: cards host absolutely-positioned dropdowns (medicine
      // search) that must be free to overflow the card bounds
      overflow: clip ? 'hidden' : 'visible',
    },
    !flat && (hovered && onPress ? shadow.hover : shadow.card),
    style,
  ];

  if (!onPress) return <View style={skin}>{body}</View>;

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [skin, { opacity: pressed ? 0.94 : 1 }]}
    >
      {body}
    </Pressable>
  );
}

/**
 * Responsive tile grid. Measures its own width and packs children into as many
 * equal columns as fit at `min` px each — so the same markup gives 1 column on
 * a phone, 2 on a tablet and 4 on a desktop with no breakpoint branching.
 */
export function Grid({
  children,
  min = 240,
  gap = spacing.md,
  maxColumns,
  style,
}: {
  children: React.ReactNode;
  min?: number;
  gap?: number;
  maxColumns?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [width, setWidth] = useState(0);
  const items = React.Children.toArray(children).filter(Boolean);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Math.abs(w - width) > 1) setWidth(w);
  };

  let cols = Math.max(1, Math.floor((width + gap) / (min + gap)));
  if (maxColumns) cols = Math.min(cols, maxColumns);
  cols = Math.min(cols, Math.max(1, items.length));

  // Balance the rows so four tiles land as 2+2 rather than 3+1: keep the row
  // count that `cols` implies, then spread the items evenly across those rows.
  if (items.length > cols) {
    const rows = Math.ceil(items.length / cols);
    cols = Math.ceil(items.length / rows);
  }

  // Before the first layout pass we do not know the width; render full-bleed
  // rows so nothing flashes at the wrong size.
  const basis = width > 0 ? (width - gap * (cols - 1)) / cols : undefined;

  return (
    <View onLayout={onLayout} style={[{ flexDirection: 'row', flexWrap: 'wrap', gap }, style]}>
      {items.map((child, i) => (
        <View key={i} style={[{ minWidth: 0 }, basis ? { width: basis } : { width: '100%' }]}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Simple horizontal/vertical stack — removes dozens of one-off style objects. */
export function Stack({
  children,
  row,
  gap = spacing.md,
  align,
  justify,
  wrap,
  flex,
  style,
}: {
  children?: React.ReactNode;
  row?: boolean;
  gap?: number;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  wrap?: boolean;
  flex?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          flexDirection: row ? 'row' : 'column',
          gap,
          alignItems: align,
          justifyContent: justify,
          flexWrap: wrap ? 'wrap' : 'nowrap',
          flex,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider({ vertical, style }: { vertical?: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        vertical
          ? { width: 1, alignSelf: 'stretch', backgroundColor: colors.border }
          : { height: 1, backgroundColor: colors.border },
        style,
      ]}
    />
  );
}

export function Spacer({ size = spacing.lg }: { size?: number }) {
  return <View style={{ height: size, width: size }} />;
}
