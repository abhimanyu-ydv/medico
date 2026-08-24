import React, { forwardRef, useState } from 'react';
import { KeyboardTypeOptions, StyleProp, TextInput, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fontSize, radius, shadow, spacing } from '../../theme/tokens';
import { Txt } from './Txt';

export interface InputProps {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  secure?: boolean;
  error?: string | null;
  hint?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  suffix?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  multiline?: boolean;
  maxLength?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  onSubmitEditing?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onKeyPress?: (e: any) => void;
  style?: StyleProp<ViewStyle>;
  required?: boolean;
  testID?: string;
  returnKeyType?: 'done' | 'go' | 'next' | 'search' | 'send';
}

export const Input = forwardRef<TextInput, InputProps>(function Input(
  {
    label,
    value,
    onChangeText,
    placeholder,
    keyboardType,
    secure,
    error,
    hint,
    icon,
    suffix,
    disabled,
    autoFocus,
    multiline,
    maxLength,
    autoCapitalize = 'sentences',
    onSubmitEditing,
    onFocus,
    onBlur,
    onKeyPress,
    style,
    required,
    testID,
    returnKeyType,
  },
  ref,
) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);

  return (
    <View style={[{ gap: spacing.xs }, style]}>
      {label ? (
        <Txt variant="label" tone="muted">
          {label}
          {required ? <Txt variant="label" tone="danger"> *</Txt> : null}
        </Txt>
      ) : null}
      <View
        style={[
          {
            flexDirection: 'row',
            alignItems: multiline ? 'flex-start' : 'center',
            gap: spacing.sm,
            backgroundColor: disabled ? colors.surfaceSunken : colors.surface,
            borderWidth: 1,
            borderColor: error ? colors.danger : focused ? colors.brand : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: multiline ? spacing.sm : 0,
            minHeight: multiline ? 88 : 44,
          },
          // soft halo instead of the browser's default focus outline
          focused && !error
            ? { shadowColor: colors.brand, shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 0 }, elevation: 2 }
            : shadow.xs,
        ]}
      >
        {icon ? (
          <Ionicons name={icon} size={16} color={focused ? colors.brand : colors.textFaint} />
        ) : null}
        <TextInput
          ref={ref}
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          keyboardType={keyboardType}
          secureTextEntry={secure && !reveal}
          editable={!disabled}
          autoFocus={autoFocus}
          multiline={multiline}
          maxLength={maxLength}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          returnKeyType={returnKeyType ?? (secure ? 'go' : multiline ? undefined : 'done')}
          accessibilityLabel={label ?? placeholder}
          onSubmitEditing={onSubmitEditing}
          onKeyPress={onKeyPress}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          style={[
            {
              flex: 1,
              color: colors.text,
              fontSize: fontSize.md,
              paddingVertical: multiline ? 0 : spacing.sm + 2,
              minHeight: multiline ? 68 : undefined,
              textAlignVertical: multiline ? 'top' : 'center',
            },
            // react-native-web adds a focus ring we already render ourselves
            { outlineStyle: 'none' } as any,
          ]}
        />
        {suffix ? (
          <Txt variant="caption" tone="faint">
            {suffix}
          </Txt>
        ) : null}
        {secure ? (
          <Ionicons
            name={reveal ? 'eye-off-outline' : 'eye-outline'}
            size={17}
            color={colors.textFaint}
            onPress={() => setReveal((r) => !r)}
          />
        ) : null}
      </View>
      {error ? (
        <Txt variant="caption" tone="danger">
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="caption" tone="faint">
          {hint}
        </Txt>
      ) : null}
    </View>
  );
});
