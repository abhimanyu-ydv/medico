import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleProp, ViewStyle } from 'react-native';

/**
 * Interaction state handed to `Touchable`'s style/children render props so a
 * caller can swap colours in step with the motion.
 */
export interface TouchState {
  hovered: boolean;
  pressed: boolean;
}

/**
 * Eases a value between 0 and 1 whenever `on` flips. Driven on the JS thread
 * so the same value can feed colour interpolations as well as transforms.
 */
export function useToggle(on: boolean, duration = 200): Animated.Value {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: on ? 1 : 0,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [on, duration, v]);
  return v;
}

/**
 * Pressable that lifts on hover and dips on press. Every interactive chrome
 * element (nav pills, header buttons, tabs, footer chips) routes through this
 * so the whole app shares one motion language.
 */
export function Touchable({
  onPress,
  style,
  children,
  lift = 0,
  pressScale = 0.97,
  disabled,
  accessibilityLabel,
  testID,
}: {
  onPress?: () => void;
  style?: StyleProp<ViewStyle> | ((s: TouchState) => StyleProp<ViewStyle>);
  children: React.ReactNode | ((s: TouchState) => React.ReactNode);
  /** px the element rises by while hovered */
  lift?: number;
  pressScale?: number;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const hoverV = useToggle(hovered && !disabled, 160);
  const pressV = useToggle(pressed && !disabled, 90);

  const translateY = hoverV.interpolate({ inputRange: [0, 1], outputRange: [0, -lift] });
  const scale = pressV.interpolate({ inputRange: [0, 1], outputRange: [1, pressScale] });

  const state: TouchState = { hovered: hovered && !disabled, pressed: pressed && !disabled };

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <Animated.View
        style={[
          typeof style === 'function' ? style(state) : style,
          { transform: [{ translateY }, { scale }] },
        ]}
      >
        {typeof children === 'function' ? children(state) : children}
      </Animated.View>
    </Pressable>
  );
}

/** Slow breathing pulse — used behind the unread-alert badge. */
export function usePulse(active: boolean): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) {
      v.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(v, { toValue: 0, duration: 1100, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, v]);
  return v;
}
