import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, shadow, spacing } from '../../theme/tokens';
import { Txt } from '../atoms/Txt';
import { IconBtn } from '../atoms/Btn';

/**
 * One modal container for every dialog in the app. Centres on desktop,
 * bottom-sheets on phones.
 */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 560,
  scroll = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
  scroll?: boolean;
}) {
  const { colors, isPhone } = useTheme();
  const Body: any = scroll ? ScrollView : View;

  return (
    <Modal visible={visible} transparent animationType={isPhone ? 'slide' : 'fade'} onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: isPhone ? 'flex-end' : 'center',
          alignItems: 'center',
          padding: isPhone ? 0 : spacing.xl,
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            {
              width: '100%',
              maxWidth: isPhone ? undefined : width,
              maxHeight: isPhone ? '92%' : '88%',
              backgroundColor: colors.surface,
              borderRadius: radius.xl,
              borderBottomLeftRadius: isPhone ? 0 : radius.xl,
              borderBottomRightRadius: isPhone ? 0 : radius.xl,
              borderWidth: 1,
              borderColor: colors.border,
              overflow: 'hidden',
            },
            shadow.raised,
          ]}
        >
          {/* grab handle — signals the sheet is dismissible on touch devices */}
          {isPhone ? (
            <View style={{ alignItems: 'center', paddingTop: spacing.sm }}>
              <View style={{ width: 40, height: 4, borderRadius: radius.pill, backgroundColor: colors.borderStrong }} />
            </View>
          ) : null}

          {title ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: spacing.md,
                padding: spacing.lg,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <View style={{ flex: 1 }}>
                <Txt variant="subheading">{title}</Txt>
                {subtitle ? (
                  <Txt variant="caption" tone="muted" style={{ marginTop: 2 }}>
                    {subtitle}
                  </Txt>
                ) : null}
              </View>
              <IconBtn icon="close" onPress={onClose} label="Close" />
            </View>
          ) : null}

          <Body
            style={scroll ? { flexGrow: 0 } : undefined}
            contentContainerStyle={scroll ? { padding: spacing.lg, gap: spacing.lg } : undefined}
          >
            {scroll ? children : <View style={{ padding: spacing.lg, gap: spacing.lg }}>{children}</View>}
          </Body>

          {footer ? (
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'flex-end',
                gap: spacing.sm,
                padding: spacing.lg,
                borderTopWidth: 1,
                borderTopColor: colors.border,
                backgroundColor: colors.surfaceAlt,
              }}
            >
              {footer}
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
