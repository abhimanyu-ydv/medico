import React, { useId } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop, Circle, RadialGradient } from 'react-native-svg';
import { gradients, GradientName } from '../../theme/tokens';

/**
 * A stop is either a plain colour, or a colour with its own opacity. Prefer the
 * object form for fades — writing a "transparent" stop as `rgba(...,0)` relies
 * on the SVG backend honouring the alpha channel, which is not dependable.
 */
export type GradientStop = string | { color: string; opacity?: number };

export interface GradientProps {
  /** a named token pair, or any explicit stop list */
  name?: GradientName;
  colors?: readonly GradientStop[];
  /** 'diagonal' (default), 'vertical' or 'horizontal' */
  direction?: 'diagonal' | 'vertical' | 'horizontal';
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** render only the fill, absolutely positioned behind siblings */
  fill?: boolean;
  opacity?: number;
}

const AXIS = {
  diagonal: { x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
  vertical: { x1: '0%', y1: '0%', x2: '0%', y2: '100%' },
  horizontal: { x1: '0%', y1: '0%', x2: '100%', y2: '0%' },
};

/**
 * Linear-gradient surface. Uses react-native-svg so the same code paints on
 * web, iOS and Android — no platform branches, no extra dependency.
 */
export function Gradient({
  name = 'brand',
  colors,
  direction = 'diagonal',
  style,
  children,
  fill,
  opacity = 1,
}: GradientProps) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const stops = colors ?? gradients[name];
  const axis = AXIS[direction];

  const paint = (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} {...axis}>
          {stops.map((stop, i) => {
            const color = typeof stop === 'string' ? stop : stop.color;
            const alpha = typeof stop === 'string' ? 1 : stop.opacity ?? 1;
            return (
              <Stop
                key={i}
                offset={`${(i / Math.max(1, stops.length - 1)) * 100}%`}
                stopColor={color}
                stopOpacity={alpha * opacity}
              />
            );
          })}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );

  if (fill) return paint;

  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      {paint}
      {children}
    </View>
  );
}

/**
 * Soft radial light bloom, used to give dark hero panels depth. Purely
 * decorative — always absolutely positioned and non-interactive.
 */
export function Glow({
  color,
  size = 320,
  style,
  opacity = 0.5,
}: {
  color: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
  opacity?: number;
}) {
  const id = `r${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={color} stopOpacity={opacity} />
            <Stop offset="100%" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
