import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';
import { Txt } from '../atoms/Txt';

export type Column<T> = {
  key: string;
  title: string;
  /** flex weight; use `width` for fixed columns */
  flex?: number;
  width?: number;
  align?: 'left' | 'right' | 'center';
  render: (row: T, index: number) => React.ReactNode;
  /** hide this column on narrow screens */
  hideOnPhone?: boolean;
};

/**
 * Data table with a horizontal scroller. Generic over the row type so every
 * list screen (inventory, sales, patients…) reuses the same rendering path.
 */
export function Table<T>({
  columns,
  rows,
  keyExtractor,
  onRowPress,
  minWidth = 720,
  empty,
  maxHeight,
}: {
  columns: Column<T>[];
  rows: T[];
  keyExtractor: (row: T, i: number) => string;
  onRowPress?: (row: T) => void;
  minWidth?: number;
  empty?: React.ReactNode;
  maxHeight?: number;
}) {
  const { colors, isPhone } = useTheme();
  const cols = columns.filter((c) => !(isPhone && c.hideOnPhone));

  const cellStyle = (c: Column<T>) => ({
    flex: c.width ? undefined : c.flex ?? 1,
    width: c.width,
    minWidth: 0,
    paddingHorizontal: spacing.sm,
    alignItems: (c.align === 'right' ? 'flex-end' : c.align === 'center' ? 'center' : 'flex-start') as
      | 'flex-end'
      | 'center'
      | 'flex-start',
    justifyContent: 'center' as const,
  });

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
      <View style={{ minWidth: isPhone ? undefined : minWidth, flex: 1 }}>
        <View
          style={{
            flexDirection: 'row',
            paddingVertical: spacing.sm,
            paddingHorizontal: spacing.sm,
            backgroundColor: colors.surfaceAlt,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          {cols.map((c) => (
            <View key={c.key} style={cellStyle(c)}>
              <Txt variant="caption" tone="muted" style={{ letterSpacing: 0.6 }}>
                {c.title.toUpperCase()}
              </Txt>
            </View>
          ))}
        </View>

        {rows.length === 0 ? (
          <View>{empty}</View>
        ) : (
          <ScrollView style={maxHeight ? { maxHeight } : undefined} nestedScrollEnabled>
            {rows.map((row, i) => (
              <Pressable
                key={keyExtractor(row, i)}
                onPress={onRowPress ? () => onRowPress(row) : undefined}
                style={({ pressed, hovered }: any) => ({
                  flexDirection: 'row',
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.sm,
                  borderBottomWidth: i === rows.length - 1 ? 0 : 1,
                  borderBottomColor: colors.borderSoft,
                  backgroundColor:
                    (pressed || hovered) && onRowPress ? colors.surfaceHover : 'transparent',
                })}
              >
                {cols.map((c) => (
                  <View key={c.key} style={cellStyle(c)}>
                    {c.render(row, i)}
                  </View>
                ))}
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
    </ScrollView>
  );
}

/** Label/value pair used in detail panels and receipts. */
export function KeyValue({
  label,
  value,
  tone = 'default',
  bold,
}: {
  label: string;
  value: React.ReactNode;
  tone?: 'default' | 'muted' | 'brand' | 'danger' | 'ok';
  bold?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
      <Txt variant="label" tone="muted">
        {label}
      </Txt>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Txt variant="label" tone={tone} bold={bold}>
          {value}
        </Txt>
      ) : (
        value
      )}
    </View>
  );
}
