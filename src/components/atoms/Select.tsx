import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, shadow, spacing } from '../../theme/tokens';
import { Txt } from './Txt';

export interface Option<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
}

/** Dropdown that works identically on web, iOS and Android (no native picker quirks). */
export function Select<T extends string = string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select…',
  disabled,
  style,
  required,
}: {
  label?: string;
  value: T | '';
  options: Option<T>[];
  onChange: (v: T) => void;
  placeholder?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  required?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);

  return (
    <View style={[{ gap: spacing.xs }, style]}>
      {label ? (
        <Txt variant="label" tone="muted">
          {label}
          {required ? <Txt variant="label" tone="danger"> *</Txt> : null}
        </Txt>
      ) : null}
      <Pressable
        onPress={() => !disabled && setOpen(true)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
          minHeight: 42,
          paddingHorizontal: spacing.md,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          backgroundColor: disabled ? colors.surfaceSunken : colors.surface,
          opacity: disabled ? 0.7 : 1,
        }}
      >
        <Txt tone={current ? 'default' : 'faint'} numberOfLines={1} style={{ flex: 1 }}>
          {current?.label ?? placeholder}
        </Txt>
        <Ionicons name="chevron-down" size={16} color={colors.textFaint} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: 'center',
            alignItems: 'center',
            padding: spacing.xl,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              {
                width: '100%',
                maxWidth: 420,
                maxHeight: '75%',
                backgroundColor: colors.surface,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: colors.border,
                overflow: 'hidden',
              },
              shadow.raised,
            ]}
          >
            {label ? (
              <View
                style={{
                  padding: spacing.lg,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                }}
              >
                <Txt variant="subheading">{label}</Txt>
              </View>
            ) : null}
            <ScrollView>
              {options.map((o) => {
                const active = o.value === value;
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingHorizontal: spacing.lg,
                      paddingVertical: spacing.md,
                      backgroundColor: pressed || active ? colors.surfaceSunken : 'transparent',
                    })}
                  >
                    <View style={{ flex: 1 }}>
                      <Txt tone={active ? 'brand' : 'default'}>{o.label}</Txt>
                      {o.hint ? (
                        <Txt variant="caption" tone="faint">
                          {o.hint}
                        </Txt>
                      ) : null}
                    </View>
                    {active ? <Ionicons name="checkmark" size={18} color={colors.brand} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

/** Inline segmented switch for 2–4 mutually exclusive choices. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  style,
}: {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          backgroundColor: colors.surfaceSunken,
          borderRadius: radius.md,
          padding: 3,
          gap: 3,
        },
        style,
      ]}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingVertical: spacing.sm,
              borderRadius: radius.sm,
              backgroundColor: active ? colors.surface : 'transparent',
            }}
          >
            <Txt variant="label" tone={active ? 'brand' : 'muted'}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
