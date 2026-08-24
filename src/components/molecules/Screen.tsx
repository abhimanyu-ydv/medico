import React from 'react';
import { ScrollView, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';
import { Txt } from '../atoms/Txt';

/** Standard padded, scrollable page body with an optional header row. */
export function Screen({
  children,
  title,
  subtitle,
  actions,
  scroll = true,
  maxWidth = 1320,
  padded = true,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  scroll?: boolean;
  maxWidth?: number;
  padded?: boolean;
}) {
  const { isPhone, gutter, colors } = useTheme();
  const pad = padded ? gutter : 0;

  const header =
    title || actions ? (
      <View
        style={{
          flexDirection: isPhone ? 'column' : 'row',
          alignItems: isPhone ? 'stretch' : 'flex-end',
          justifyContent: 'space-between',
          gap: spacing.md,
          marginBottom: spacing.xl,
        }}
      >
        <View style={{ flexShrink: 1, gap: 6 }}>
          {title ? <Txt variant={isPhone ? 'heading' : 'title'}>{title}</Txt> : null}
          {title ? (
            <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: colors.brand }} />
          ) : null}
          {subtitle ? (
            <Txt variant="body" tone="muted">
              {subtitle}
            </Txt>
          ) : null}
        </View>
        {actions ? (
          <View
            style={{
              flexDirection: 'row',
              gap: spacing.sm,
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: isPhone ? 'flex-start' : 'flex-end',
            }}
          >
            {actions}
          </View>
        ) : null}
      </View>
    ) : null;

  const body = (
    <View style={{ width: '100%', maxWidth, alignSelf: 'center', padding: pad }}>
      {header}
      {children}
    </View>
  );

  if (!scroll) return <View style={{ flex: 1 }}>{body}</View>;

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: spacing.xxxl }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {body}
    </ScrollView>
  );
}

/**
 * Responsive row that stacks into a column below the tablet breakpoint. Pass
 * `stackOnTablet` for layouts whose side column needs the full desktop width.
 */
export function Row({
  children,
  gap = spacing.lg,
  align = 'stretch',
  stackOnTablet,
}: {
  children: React.ReactNode;
  gap?: number;
  align?: any;
  stackOnTablet?: boolean;
}) {
  const { isPhone, isTablet } = useTheme();
  const stacked = isPhone || (stackOnTablet && isTablet);
  return (
    <View style={{ flexDirection: stacked ? 'column' : 'row', gap, alignItems: stacked ? 'stretch' : align }}>
      {children}
    </View>
  );
}
