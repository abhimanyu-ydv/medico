import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, shadow, spacing } from '../../theme/tokens';
import { Txt } from '../atoms/Txt';
import { Badge } from '../atoms/Badge';
import { Input } from '../atoms/Input';
import { useAuth } from '../../state/AuthContext';
import { useDb } from '../../state/DbContext';
import { useNav } from '../../state/NavContext';
import { NAV_ITEMS, allowedRoute } from '../../navigation/routes';
import { rank, contains } from '../../utils/search';
import { stockOnHand } from '../../services/stock';
import { defaultBatchFor } from '../../services/billing';
import { money } from '../../utils/format';

type Hit = {
  id: string;
  kind: 'page' | 'patient' | 'product';
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  run: () => void;
};

/**
 * Spotlight-style jump: pages, patients and medicines from one box.
 * Wired to ⌘K / Ctrl+K so a busy till never hunts through the nav row.
 */
export function CommandPalette({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, isPhone } = useTheme();
  const { user } = useAuth();
  const { db } = useDb();
  const nav = useNav();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setCursor(0);
      return;
    }
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [visible]);

  const hits = useMemo<Hit[]>(() => {
    const q = query.trim();
    const pages = (user ? NAV_ITEMS.filter((i) => allowedRoute(user.role, i.name)) : []).filter(
      (i) => !q || contains(q, i.label, i.name, i.group),
    );

    const pageHits: Hit[] = pages.map((item) => ({
      id: `page-${item.name}`,
      kind: 'page',
      icon: item.icon,
      title: item.label,
      subtitle: item.group,
      run: () => {
        nav.go(item.name);
        onClose();
      },
    }));

    if (!q) return pageHits;

    const patients = db.customers
      .all()
      .filter((c) => contains(q, c.name, c.phone, c.patientId, c.altPhone))
      .slice(0, 5)
      .map((c) => ({
        id: `pat-${c.id}`,
        kind: 'patient' as const,
        icon: 'person-outline' as const,
        title: c.name,
        subtitle: `${c.patientId} · ${c.phone}`,
        run: () => {
          nav.navigate('patient', { id: c.id });
          onClose();
        },
      }));

    const products = rank(q, db.products.find((p) => p.active), 6).map((p) => {
      const onHand = stockOnHand(db, p.id);
      const batch = defaultBatchFor(db, p.id);
      const price = batch ? money(batch.sellingPrice || batch.mrp) : '—';
      return {
        id: `prod-${p.id}`,
        kind: 'product' as const,
        icon: 'medkit-outline' as const,
        title: p.name,
        subtitle: `${p.composition ?? p.form} · ${onHand} in stock · ${price}`,
        run: () => {
          nav.navigate('product', { id: p.id });
          onClose();
        },
      };
    });

    return [...pageHits.slice(0, 6), ...patients, ...products];
  }, [query, user, db, nav, onClose]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  const run = (hit?: Hit) => {
    (hit ?? hits[cursor])?.run();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: isPhone ? 'flex-start' : 'flex-start',
          alignItems: 'center',
          paddingTop: isPhone ? 72 : 120,
          paddingHorizontal: spacing.lg,
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            {
              width: '100%',
              maxWidth: 640,
              backgroundColor: colors.surface,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.border,
              overflow: 'hidden',
            },
            shadow.raised,
          ]}
        >
          <View style={{ padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Input
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              placeholder="Jump to a page, patient or medicine…"
              icon="search"
              autoCapitalize="none"
              onKeyPress={(e: any) => {
                const key = e?.nativeEvent?.key;
                if (key === 'ArrowDown') {
                  e.preventDefault?.();
                  setCursor((c) => Math.min(hits.length - 1, c + 1));
                } else if (key === 'ArrowUp') {
                  e.preventDefault?.();
                  setCursor((c) => Math.max(0, c - 1));
                } else if (key === 'Escape') {
                  onClose();
                }
              }}
              onSubmitEditing={() => run()}
            />
            <Txt variant="caption" tone="faint" style={{ marginTop: spacing.xs }}>
              {Platform.OS === 'web' ? '↑↓ to move · Enter to open · Esc to close' : 'Tap a result to open'}
            </Txt>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 420 }}>
            {hits.length === 0 ? (
              <View style={{ padding: spacing.xl }}>
                <Txt variant="label" tone="muted">
                  Nothing matches “{query}”
                </Txt>
              </View>
            ) : (
              hits.map((hit, i) => (
                <Pressable
                  key={hit.id}
                  onPress={() => run(hit)}
                  onHoverIn={() => setCursor(i)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingHorizontal: spacing.lg,
                    paddingVertical: spacing.md,
                    backgroundColor: i === cursor ? colors.surfaceSunken : 'transparent',
                    borderBottomWidth: 1,
                    borderBottomColor: colors.borderSoft,
                  }}
                >
                  <Ionicons name={hit.icon} size={18} color={i === cursor ? colors.brand : colors.textMuted} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt variant="label" numberOfLines={1}>
                      {hit.title}
                    </Txt>
                    {hit.subtitle ? (
                      <Txt variant="caption" tone="faint" numberOfLines={1}>
                        {hit.subtitle}
                      </Txt>
                    ) : null}
                  </View>
                  <Badge
                    label={hit.kind === 'page' ? 'page' : hit.kind === 'patient' ? 'patient' : 'medicine'}
                    tone={hit.kind === 'page' ? 'brand' : hit.kind === 'patient' ? 'info' : 'ok'}
                  />
                </Pressable>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
