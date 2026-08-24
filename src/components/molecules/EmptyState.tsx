import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { Txt } from '../atoms/Txt';
import { Btn } from '../atoms/Btn';

export function EmptyState({
  icon = 'file-tray-outline',
  title,
  message,
  actionLabel,
  onAction,
  compact,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingVertical: compact ? spacing.xl : spacing.xxxl,
        paddingHorizontal: spacing.lg,
      }}
    >
      <View
        style={{
          width: compact ? 48 : 68,
          height: compact ? 48 : 68,
          borderRadius: radius.pill,
          backgroundColor: colors.surfaceSunken,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.xs,
        }}
      >
        <Ionicons name={icon} size={compact ? 22 : 32} color={colors.textFaint} />
      </View>
      <Txt variant="subheading" tone="muted" center>
        {title}
      </Txt>
      {message ? (
        <Txt variant="caption" tone="faint" center style={{ maxWidth: 340 }}>
          {message}
        </Txt>
      ) : null}
      {actionLabel && onAction ? (
        <Btn title={actionLabel} onPress={onAction} kind="outline" size="sm" style={{ marginTop: spacing.sm }} />
      ) : null}
    </View>
  );
}

export function Loader({ label }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ padding: spacing.xxl, alignItems: 'center', gap: spacing.md }}>
      <ActivityIndicator color={colors.brand} />
      {label ? (
        <Txt variant="caption" tone="faint">
          {label}
        </Txt>
      ) : null}
    </View>
  );
}
