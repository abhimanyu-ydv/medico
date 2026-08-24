import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { Glow } from './Gradient';

/**
 * Living aurora behind every screen — three drifting phosphor blooms.
 * Cheap GPU-wise: only opacity + translate, no layout.
 */
export function Ambient({ children }: { children?: React.ReactNode }) {
  const { colors, scheme } = useTheme();
  const a = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(a, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [a]);

  const drift = a.interpolate({ inputRange: [0, 1], outputRange: [0, 48] });
  const driftB = a.interpolate({ inputRange: [0, 1], outputRange: [0, -36] });
  const fade = a.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, overflow: 'hidden' }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={{ position: 'absolute', top: -80, left: -60, opacity: fade, transform: [{ translateX: drift }] }}>
          <Glow color={colors.brand} size={520} opacity={scheme === 'dark' ? 0.28 : 0.22} />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', top: 120, right: -140, opacity: fade, transform: [{ translateY: driftB }] }}>
          <Glow color={colors.accent} size={460} opacity={scheme === 'dark' ? 0.26 : 0.16} />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', bottom: -160, left: '28%', transform: [{ translateX: driftB }] }}>
          <Glow color={colors.info} size={480} opacity={scheme === 'dark' ? 0.18 : 0.12} />
        </Animated.View>
        {Platform.OS === 'web' ? <View style={grid} /> : null}
      </View>
      {children}
    </View>
  );
}

const grid: any = {
  ...StyleSheet.absoluteFillObject,
  backgroundImage:
    'linear-gradient(rgba(140,190,220,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(140,190,220,0.04) 1px, transparent 1px)',
  backgroundSize: '48px 48px',
  opacity: 0.45,
  maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
};
