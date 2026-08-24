import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { glow, radius, shadow, spacing } from '../theme/tokens';
import { Gradient, Glow } from '../components/atoms/Gradient';
import { Txt } from '../components/atoms/Txt';
import { Badge } from '../components/atoms/Badge';
import { Divider } from '../components/atoms/Card';
import { Touchable, usePulse, useToggle } from '../components/atoms/Interactive';
import { Sheet } from '../components/molecules/Sheet';
import { AppFooter } from './AppFooter';
import { useAuth } from '../state/AuthContext';
import { useDb } from '../state/DbContext';
import { useNav } from '../state/NavContext';
import { GROUP_LABELS, NavItem, navItemsFor, ROUTE_TITLES } from './routes';
import { expiryAlerts, lowStockAlerts } from '../services/stock';
import { initials } from '../utils/format';
import { useCart } from '../state/CartContext';
import { CommandPalette } from '../components/organisms/CommandPalette';

const GROUPS = ['counter', 'store', 'admin'] as const;

/**
 * Responsive application frame: a two-tier top bar (dark brand row + a
 * horizontal nav row) on tablet and desktop, and a compact brand row with a
 * bottom tab bar on phones. Screens render inside `children` and never worry
 * about layout.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { colors, isPhone } = useTheme();
  const { user, signOut } = useAuth();
  const { db, version } = useDb();
  const nav = useNav();
  const cart = useCart();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // tracks whether the nav row overflows, so the edge fades only show when
  // there is actually more to scroll to
  const [navW, setNavW] = useState(0);
  const [navContentW, setNavContentW] = useState(0);
  const [navX, setNavX] = useState(0);

  const items = useMemo(() => (user ? navItemsFor(user.role) : []), [user]);

  const alertCount = useMemo(
    () => expiryAlerts(db, db.settings.expiryWarnDays).length + lowStockAlerts(db).length,
    [db, version],
  );

  const badgeFor = (name: NavItem['name']): number | undefined => {
    if (name === 'alerts') return alertCount || undefined;
    if (name === 'billing') return cart.items.length || undefined;
    return undefined;
  };

  /** Horizontal nav pill — the desktop/tablet equivalent of the old sidebar row. */
  const NavPill = ({ item }: { item: NavItem }) => {
    const active = nav.route.name === item.name;
    const count = badgeFor(item.name);
    const on = useToggle(active);

    // the underline sweeps out from the centre as a section becomes current
    const underlineScale = on.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

    return (
      <Touchable onPress={() => nav.go(item.name)} lift={2} pressScale={0.96}>
        {({ hovered }) => (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
              borderRadius: radius.md,
              backgroundColor: active
                ? colors.brandSoft
                : hovered
                  ? colors.surfaceSunken
                  : 'transparent',
            }}
          >
            <Ionicons
              name={item.icon}
              size={17}
              color={active ? colors.brand : hovered ? colors.text : colors.textMuted}
            />
            <Txt
              variant="label"
              numberOfLines={1}
              style={{ color: active ? colors.brandDark : hovered ? colors.text : colors.textMuted }}
            >
              {item.label}
            </Txt>
            {count ? <Badge label={String(count)} tone={item.name === 'alerts' ? 'danger' : 'brand'} /> : null}

            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: spacing.md,
                right: spacing.md,
                bottom: 3,
                height: 2,
                borderRadius: radius.pill,
                backgroundColor: colors.brand,
                transform: [{ scaleX: underlineScale }],
              }}
            />
          </View>
        )}
      </Touchable>
    );
  };

  /** Tier 1 — dark brand bar carrying identity and the global actions. */
  const BrandBar = (
    <Gradient
      name="sidebar"
      direction="horizontal"
      style={{ paddingTop: insets.top + spacing.sm, paddingBottom: spacing.sm, zIndex: 6 }}
    >
      <Glow color={colors.brand} size={260} opacity={0.20} style={{ top: -150, left: -60 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg }}>
        <Touchable
          onPress={() => nav.go('dashboard')}
          accessibilityLabel="Dashboard"
          lift={1}
          pressScale={0.98}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexShrink: 1, minWidth: 0 }}
        >
          {({ hovered }) => (
            <>
              <Gradient
                name="brand"
                style={[
                  { width: 34, height: 34, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
                  glow(colors.brand, hovered ? 0.75 : 0.45),
                ]}
              >
                <Ionicons name="medkit" size={18} color="#fff" />
              </Gradient>
              <View style={{ flexShrink: 1, minWidth: 0 }}>
                <Txt variant="label" style={{ color: '#fff' }} numberOfLines={1}>
                  {db.settings.storeName}
                </Txt>
                {!isPhone ? (
                  <Txt
                    variant="caption"
                    style={{ color: hovered ? colors.brandLight : colors.sidebarText }}
                    numberOfLines={1}
                  >
                    Pharmacy manager
                  </Txt>
                ) : null}
              </View>
            </>
          )}
        </Touchable>

        <View style={{ flex: 1, minWidth: 0 }} />

        <Touchable
          accessibilityLabel="Search"
          onPress={() => setPaletteOpen(true)}
          pressScale={0.9}
          style={({ hovered }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            paddingVertical: spacing.xs,
            paddingHorizontal: isPhone ? spacing.sm : spacing.md,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: hovered ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)',
            backgroundColor: hovered ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.05)',
          })}
        >
          {({ hovered }) => (
            <>
              <Ionicons name="search" size={16} color={hovered ? '#fff' : colors.sidebarText} />
              {!isPhone ? (
                <>
                  <Txt variant="caption" style={{ color: hovered ? '#fff' : colors.sidebarText }}>
                    Search
                  </Txt>
                  <View
                    style={{
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 4,
                      backgroundColor: 'rgba(255,255,255,0.08)',
                    }}
                  >
                    <Txt variant="caption" style={{ color: colors.sidebarText, fontSize: 10 }}>
                      {Platform.OS === 'web' ? '⌘K' : 'Go'}
                    </Txt>
                  </View>
                </>
              ) : null}
            </>
          )}
        </Touchable>

        <View>
          <Touchable
            accessibilityLabel="Alerts"
            onPress={() => nav.go('alerts')}
            pressScale={0.9}
            style={({ hovered }) => ({
              padding: spacing.sm,
              borderRadius: radius.md,
              backgroundColor: hovered ? 'rgba(255,255,255,0.12)' : 'transparent',
            })}
          >
            {({ hovered }) => (
              <Ionicons
                name={hovered ? 'notifications' : 'notifications-outline'}
                size={20}
                color={hovered ? '#fff' : colors.sidebarText}
              />
            )}
          </Touchable>
          {alertCount ? <AlertBadge count={alertCount} /> : null}
        </View>

        <ThemeToggle />

        <Touchable
          onPress={() => setAccountOpen(true)}
          accessibilityLabel="Account"
          lift={1}
          pressScale={0.97}
          style={({ hovered }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            paddingVertical: spacing.xs,
            paddingHorizontal: spacing.xs,
            paddingRight: isPhone ? spacing.xs : spacing.md,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: hovered ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)',
            backgroundColor: hovered ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.05)',
          })}
        >
          {({ hovered }) => (
            <>
              <Gradient
                name="brand"
                style={[
                  { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
                  hovered ? glow(colors.brand, 0.6) : null,
                ]}
              >
                <Txt variant="caption" bold style={{ color: '#fff' }}>
                  {initials(user?.fullName ?? 'U')}
                </Txt>
              </Gradient>
              {!isPhone ? (
                <>
                  <Txt variant="caption" style={{ color: '#fff' }} numberOfLines={1}>
                    {user?.fullName}
                  </Txt>
                  <Ionicons name="chevron-down" size={13} color={hovered ? '#fff' : colors.sidebarText} />
                </>
              ) : null}
            </>
          )}
        </Touchable>
      </View>

      {/* brand hairline ties the dark header to the light nav row below */}
      <Gradient
        colors={[colors.brand, colors.accent, colors.brand]}
        direction="horizontal"
        style={{ height: 2, marginTop: spacing.sm, marginBottom: -spacing.sm }}
      />
    </Gradient>
  );

  /** Tier 2 — the nav row itself, scrollable so it never overflows. */
  const NavBar = (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          zIndex: 5,
        },
        shadow.xs,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {nav.canGoBack ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, gap: spacing.sm }}>
            <Pressable
              accessibilityLabel="Back"
              onPress={nav.goBack}
              style={({ pressed, hovered }: any) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.xs,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.sm,
                borderRadius: radius.md,
                backgroundColor: pressed || hovered ? colors.surfaceSunken : 'transparent',
              })}
            >
              <Ionicons name="arrow-back" size={18} color={colors.text} />
              <Txt variant="label" numberOfLines={1}>
                {ROUTE_TITLES[nav.route.name]}
              </Txt>
            </Pressable>
            <Divider vertical style={{ height: 22 }} />
          </View>
        ) : null}

        <View style={{ flex: 1, minWidth: 0 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            onLayout={(e) => setNavW(e.nativeEvent.layout.width)}
            onContentSizeChange={(w) => setNavContentW(w)}
            onScroll={(e) => setNavX(e.nativeEvent.contentOffset.x)}
            contentContainerStyle={{
              alignItems: 'center',
              gap: spacing.xs,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            }}
          >
            {GROUPS.map((group, gi) => {
              const groupItems = items.filter((i) => i.group === group);
              if (!groupItems.length) return null;
              return (
                <React.Fragment key={group}>
                  {gi > 0 ? <Divider vertical style={{ height: 20, marginHorizontal: spacing.sm }} /> : null}
                  {groupItems.map((item) => (
                    <NavPill key={item.name} item={item} />
                  ))}
                </React.Fragment>
              );
            })}
          </ScrollView>

          {navX > 4 ? (
            <Gradient
              colors={[{ color: colors.surface, opacity: 1 }, { color: colors.surface, opacity: 0 }]}
              direction="horizontal"
              style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 28 }}
            />
          ) : null}
          {navContentW - navW - navX > 4 ? (
            <Gradient
              colors={[{ color: colors.surface, opacity: 0 }, { color: colors.surface, opacity: 1 }]}
              direction="horizontal"
              style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 28 }}
            />
          ) : null}
        </View>
      </View>
    </View>
  );

  // phones keep four primary destinations plus a "More" sheet for the rest
  const primaryItems = items.filter((i) => i.primary).slice(0, 4);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {BrandBar}
      {!isPhone ? NavBar : null}

      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>

      {!isPhone ? <AppFooter alertCount={alertCount} /> : null}

      {isPhone ? (
        <View
          style={[
            {
              flexDirection: 'row',
              justifyContent: 'space-around',
              alignItems: 'center',
              borderTopWidth: 1,
              borderTopColor: colors.border,
              backgroundColor: colors.surface,
              paddingBottom: insets.bottom + spacing.xs,
            },
            shadow.raised,
          ]}
        >
          {primaryItems.map((item) => (
            <TabButton
              key={item.name}
              icon={item.icon}
              label={item.label.split(' ')[0]}
              active={nav.route.name === item.name}
              count={badgeFor(item.name)}
              onPress={() => nav.go(item.name)}
            />
          ))}

          <TabButton
            icon="ellipsis-horizontal"
            label="More"
            active={menuOpen}
            onPress={() => setMenuOpen(true)}
          />
        </View>
      ) : null}

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title="Go to" width={460}>
        <View style={{ gap: spacing.lg }}>
          {GROUPS.map((group) => {
            const groupItems = items.filter((i) => i.group === group);
            if (!groupItems.length) return null;
            return (
              <View key={group} style={{ gap: 2 }}>
                <Txt variant="caption" tone="faint" style={{ letterSpacing: 1.1, marginBottom: spacing.xs }}>
                  {GROUP_LABELS[group].toUpperCase()}
                </Txt>
                {groupItems.map((item) => {
                  const active = nav.route.name === item.name;
                  const count = badgeFor(item.name);
                  return (
                    <Pressable
                      key={item.name}
                      onPress={() => {
                        nav.go(item.name);
                        setMenuOpen(false);
                      }}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: spacing.md,
                        padding: spacing.md,
                        borderRadius: radius.md,
                        backgroundColor: active ? colors.brandSoft : pressed ? colors.surfaceSunken : 'transparent',
                      })}
                    >
                      <Ionicons name={item.icon} size={19} color={active ? colors.brand : colors.textMuted} />
                      <Txt variant="label" style={{ flex: 1, minWidth: 0, color: active ? colors.brandDark : colors.text }}>
                        {item.label}
                      </Txt>
                      {count ? (
                        <Badge label={String(count)} tone={item.name === 'alerts' ? 'danger' : 'brand'} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </View>
      </Sheet>

      <Sheet
        visible={accountOpen}
        onClose={() => setAccountOpen(false)}
        title={user?.fullName}
        subtitle={`Signed in as ${user?.role}`}
        width={420}
      >
        <AccountMenu
          onClose={() => setAccountOpen(false)}
          onSignOut={() => {
            setAccountOpen(false);
            signOut();
          }}
        />
      </Sheet>

      <CommandPalette visible={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </View>
  );
}

/**
 * Phone tab. The active pill grows behind the glyph and the icon rises, so the
 * current destination is legible without relying on colour alone.
 */
function TabButton({
  icon,
  label,
  active,
  count,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  count?: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const on = useToggle(active);

  return (
    <Touchable onPress={onPress} accessibilityLabel={label} pressScale={0.92}>
      {() => (
        <View style={{ alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.xs, gap: 3, width: 68 }}>
          <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.xs + 1 }}>
            <Animated.View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                borderRadius: radius.pill,
                backgroundColor: colors.brandSoft,
                opacity: on,
                transform: [{ scale: on.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
              }}
            />
            <Animated.View
              style={{ transform: [{ translateY: on.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) }] }}
            >
              <Ionicons name={icon} size={20} color={active ? colors.brand : colors.textMuted} />
            </Animated.View>
            {count ? (
              <View
                style={{
                  position: 'absolute',
                  top: -4,
                  right: 2,
                  minWidth: 15,
                  height: 15,
                  paddingHorizontal: 3,
                  borderRadius: radius.pill,
                  backgroundColor: colors.danger,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Txt variant="caption" style={{ color: '#fff', fontSize: 9 }}>
                  {count > 9 ? '9+' : count}
                </Txt>
              </View>
            ) : null}
          </View>
          <Txt variant="caption" tone={active ? 'brand' : 'faint'} bold={active} numberOfLines={1}>
            {label}
          </Txt>
        </View>
      )}
    </Touchable>
  );
}

/** Unread count with a slow halo so it reads as live, not decorative. */
function AlertBadge({ count }: { count: number }) {
  const { colors } = useTheme();
  const pulse = usePulse(count > 0);

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0 }}>
      <Animated.View
        style={{
          position: 'absolute',
          top: -3,
          left: -3,
          right: -3,
          bottom: -3,
          borderRadius: radius.pill,
          backgroundColor: colors.danger,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
          transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.35] }) }],
        }}
      />
      <View
        style={{
          minWidth: 16,
          height: 16,
          paddingHorizontal: 3,
          borderRadius: radius.pill,
          backgroundColor: colors.danger,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Txt variant="caption" bold style={{ color: '#fff', fontSize: 9 }}>
          {count > 9 ? '9+' : count}
        </Txt>
      </View>
    </View>
  );
}

function ThemeToggle() {
  const { colors, toggle, scheme } = useTheme();
  const dark = scheme === 'dark';
  const spin = useToggle(dark, 260);

  return (
    <Touchable
      accessibilityLabel="Theme"
      onPress={toggle}
      pressScale={0.9}
      style={({ hovered }) => ({
        padding: spacing.sm,
        borderRadius: radius.md,
        backgroundColor: hovered ? 'rgba(255,255,255,0.12)' : 'transparent',
      })}
    >
      {({ hovered }) => (
        <Animated.View
          style={{
            transform: [
              { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
            ],
          }}
        >
          <Ionicons
            name={dark ? 'sunny-outline' : 'moon-outline'}
            size={20}
            color={hovered ? '#fff' : colors.sidebarText}
          />
        </Animated.View>
      )}
    </Touchable>
  );
}

function AccountMenu({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const nav = useNav();
  const { user } = useAuth();
  const { colors } = useTheme();

  const Row = ({ icon, label, onPress, danger }: { icon: any; label: string; onPress: () => void; danger?: boolean }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radius.md,
        backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
      })}
    >
      <Ionicons name={icon} size={18} color={danger ? colors.danger : colors.textMuted} />
      <Txt variant="label" tone={danger ? 'danger' : 'default'}>
        {label}
      </Txt>
    </Pressable>
  );

  return (
    <View style={{ gap: 2 }}>
      {user?.role === 'admin' ? (
        <Row
          icon="settings-outline"
          label="Store settings"
          onPress={() => {
            onClose();
            nav.go('settings');
          }}
        />
      ) : null}
      {user?.role === 'admin' ? (
        <Row
          icon="shield-checkmark-outline"
          label="Staff & access"
          onPress={() => {
            onClose();
            nav.go('users');
          }}
        />
      ) : null}
      <Row icon="log-out-outline" label="Sign out" onPress={onSignOut} danger />
    </View>
  );
}
