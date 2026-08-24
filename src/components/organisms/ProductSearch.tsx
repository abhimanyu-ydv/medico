import React, { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, shadow, spacing } from '../../theme/tokens';
import { Product } from '../../domain/types';
import { MedicineRef, MEDICINE_REFS } from '../../domain/medicines';
import { useDb } from '../../state/DbContext';
import { highlightSpan, matchField, MATCH_LABEL, rank } from '../../utils/search';
import { stockOnHand } from '../../services/stock';
import { topProducts } from '../../services/reports';
import { defaultBatchFor } from '../../services/billing';
import { money, productSubtitle } from '../../utils/format';
import { normalise } from '../../utils/search';
import { addDays, fmtExpiry, startOfDay } from '../../utils/dates';
import { Txt } from '../atoms/Txt';
import { Badge } from '../atoms/Badge';
import { Input } from '../atoms/Input';
import { Touchable } from '../atoms/Interactive';
import { ExpiryPill } from './ExpiryPill';

const SUGGESTION_COUNT = 8;

/** Fisher–Yates on a copy — used by the shuffle control. */
function sample<T>(items: readonly T[], n: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

/** Name with the matched characters marked, so the hit is obvious at a glance. */
function Highlight({ text, query, tone }: { text: string; query: string; tone?: 'muted' }) {
  const { colors } = useTheme();
  const span = highlightSpan(query, text);
  const variant = tone === 'muted' ? 'caption' : 'label';

  if (!span) {
    return (
      <Txt variant={variant} tone={tone} numberOfLines={1}>
        {text}
      </Txt>
    );
  }
  return (
    <Txt variant={variant} tone={tone} numberOfLines={1}>
      {text.slice(0, span.start)}
      <Txt variant={variant} bold style={{ color: colors.brandDark, backgroundColor: colors.brandSoft }}>
        {text.slice(span.start, span.end)}
      </Txt>
      {text.slice(span.end)}
    </Txt>
  );
}

/**
 * Type-ahead medicine search.
 *
 * Used both at billing and while adding stock. Matches brand name, salt
 * composition, aliases and barcode, and shows live stock + first-expiring
 * batch so the person at the counter decides without a second click.
 * Arrow keys + Enter work on desktop; tap works on mobile.
 *
 * With an empty box it suggests medicines by name — the ones actually selling,
 * plus a shuffle for browsing the catalogue at random — so staff who don't yet
 * know the range have something to pick from.
 */
export function ProductSearch({
  onSelect,
  placeholder = 'Search medicine, salt or barcode…  (e.g. dolo, paracetamol, azithro)',
  label,
  autoFocus,
  showStock = true,
  onCreateNew,
  filter,
  clearOnSelect = true,
  focusToken = 0,
  suggest = true,
  onPickReference,
}: {
  onSelect: (product: Product) => void;
  placeholder?: string;
  label?: string;
  autoFocus?: boolean;
  showStock?: boolean;
  onCreateNew?: (query: string) => void;
  filter?: (p: Product) => boolean;
  clearOnSelect?: boolean;
  /** bump this from the parent to pull the cursor back into the field (F2) */
  focusToken?: number;
  /** show medicine suggestions before anything is typed */
  suggest?: boolean;
  /**
   * When set, medicines that exist in the built-in Indian reference list but
   * not yet in this shop's catalogue are offered too. Picking one should create
   * the product (pre-filled from the reference) and carry on.
   */
  onPickReference?: (ref: MedicineRef) => void;
}) {
  const { colors } = useTheme();
  const { db, version } = useDb();
  const { height: windowHeight } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  /** bumped by the shuffle button to redraw a random set */
  const [shuffle, setShuffle] = useState(0);
  /** distance from the top of the window to this control, for flip/height maths */
  const [anchorY, setAnchorY] = useState(0);
  const wrapRef = useRef<View>(null);
  const inputRef = useRef<TextInput>(null);

  const measure = () => {
    wrapRef.current?.measureInWindow?.((_x, y) => setAnchorY(y));
  };

  React.useEffect(() => {
    if (!focusToken) return;
    inputRef.current?.focus();
    setQuery('');
  }, [focusToken]);

  React.useEffect(() => {
    if (Platform.OS !== 'web' || !open) return;
    const onDown = (e: MouseEvent) => {
      const node = wrapRef.current as unknown as { contains?: (n: EventTarget | null) => boolean } | null;
      if (node?.contains && !node.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Space below the field, minus a little breathing room. If the field sits low
  // on screen there isn't room for a dropdown, so we open upwards instead.
  const fieldHeight = label ? 74 : 52;
  const spaceBelow = windowHeight - anchorY - fieldHeight - 24;
  const spaceAbove = anchorY - 24;
  const flipUp = spaceBelow < 220 && spaceAbove > spaceBelow;
  const listMaxHeight = Math.max(160, Math.min(360, flipUp ? spaceAbove : spaceBelow));

  const pool = useMemo(
    () => db.products.find((p) => p.active && (filter ? filter(p) : true)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, version, filter],
  );

  const results = useMemo(() => rank(query, pool, 10), [query, pool]);

  /** Empty-box suggestions: what's actually selling, topped up with in-stock lines. */
  const suggestions = useMemo(() => {
    if (!suggest || !pool.length) return [];
    if (shuffle > 0) return sample(pool, SUGGESTION_COUNT);

    const byId = new Map(pool.map((p) => [p.id, p]));
    const picked: Product[] = [];
    const seen = new Set<string>();

    // topProducts ranks by revenue, which floats expensive one-offs (a pulse
    // oximeter) above the boxes that actually move. At the counter the fast
    // movers are what staff reach for, so re-rank a wider slice by units sold.
    const sellers = [...topProducts(db, addDays(startOfDay(), -29), new Date(), 60)].sort(
      (a, b) => b.units - a.units,
    );
    for (const t of sellers) {
      if (picked.length >= SUGGESTION_COUNT) break;
      const p = byId.get(t.productId);
      if (p && !seen.has(p.id)) {
        picked.push(p);
        seen.add(p.id);
      }
    }
    for (const p of pool) {
      if (picked.length >= SUGGESTION_COUNT) break;
      if (!seen.has(p.id) && stockOnHand(db, p.id) > 0) {
        picked.push(p);
        seen.add(p.id);
      }
    }
    return picked.slice(0, SUGGESTION_COUNT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, pool, shuffle, suggest]);

  /** Reference medicines the shop has never stocked — offered only while typing. */
  const referenceHits = useMemo(() => {
    if (!onPickReference || !query.trim()) return [];
    const known = new Set(pool.map((p) => normalise(p.name)));
    return rank(query, MEDICINE_REFS, 12)
      .filter((r) => !known.has(normalise(r.name)))
      .slice(0, 5);
  }, [onPickReference, query, pool]);

  const typing = query.trim().length > 0;
  const list = typing ? results : suggestions;
  const showList = open && (typing || list.length > 0 || referenceHits.length > 0);

  const pick = (product: Product) => {
    onSelect(product);
    if (clearOnSelect) setQuery('');
    setOpen(false);
    setCursor(0);
    if (Platform.OS === 'web') inputRef.current?.focus();
  };

  const onKeyPress = (e: any) => {
    const key = e?.nativeEvent?.key;
    if (!open || !list.length) return;
    if (key === 'ArrowDown') {
      e.preventDefault?.();
      setCursor((c) => Math.min(list.length - 1, c + 1));
    } else if (key === 'ArrowUp') {
      e.preventDefault?.();
      setCursor((c) => Math.max(0, c - 1));
    } else if (key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    // The suggestion list is absolutely positioned, so this wrapper must sit
    // above anything rendered after it. `elevation` does the same job on
    // Android, where zIndex alone is not enough.
    <View ref={wrapRef} onLayout={measure} style={{ zIndex: 900, elevation: 24 }}>
      <Input
        ref={inputRef}
        label={label}
        value={query}
        onChangeText={(t) => {
          setQuery(t);
          setOpen(true);
          setCursor(0);
          const code = t.trim();
          if (/^\d{8,}$/.test(code)) {
            const hit = pool.find((p) => p.barcode === code);
            if (hit) pick(hit);
          }
        }}
        onFocus={() => {
          measure();
          setOpen(true);
        }}
        placeholder={placeholder}
        icon="search"
        autoFocus={autoFocus}
        autoCapitalize="none"
        returnKeyType="search"
        onKeyPress={onKeyPress}
        onSubmitEditing={() => {
          if (list[cursor]) pick(list[cursor]);
        }}
      />

      {showList ? (
        <View
          style={[
            {
              position: 'absolute',
              ...(flipUp ? { bottom: fieldHeight } : { top: fieldHeight }),
              left: 0,
              right: 0,
              maxHeight: listMaxHeight,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.md,
              overflow: 'hidden',
              zIndex: 1000,
              elevation: 24,
            },
            shadow.raised,
          ]}
        >
          {!typing && list.length ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingLeft: spacing.md,
                paddingRight: spacing.sm,
                paddingVertical: spacing.xs,
                backgroundColor: colors.surfaceAlt,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Txt variant="caption" tone="faint" style={{ letterSpacing: 1 }}>
                {shuffle > 0 ? 'RANDOM PICKS' : 'SUGGESTED'}
              </Txt>
              <Touchable
                onPress={() => setShuffle((n) => n + 1)}
                accessibilityLabel="Shuffle suggestions"
                pressScale={0.94}
                style={({ hovered }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.xs,
                  paddingVertical: spacing.xs,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radius.sm,
                  backgroundColor: hovered ? colors.brandSoft : 'transparent',
                })}
              >
                {({ hovered }) => (
                  <>
                    <Ionicons name="shuffle" size={13} color={hovered ? colors.brand : colors.textMuted} />
                    <Txt variant="caption" style={{ color: hovered ? colors.brandDark : colors.textMuted }}>
                      Shuffle
                    </Txt>
                  </>
                )}
              </Touchable>
            </View>
          ) : null}

          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled style={{ maxHeight: listMaxHeight }}>
            {list.map((product, i) => {
              const onHand = showStock ? stockOnHand(db, product.id) : 0;
              const batch = defaultBatchFor(db, product.id);
              const low = onHand <= product.reorderLevel;
              const field = typing ? matchField(query, product) : null;
              const composition = product.composition ?? productSubtitle(product);
              return (
                <Pressable
                  key={product.id}
                  onPress={() => pick(product)}
                  onHoverIn={() => setCursor(i)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm + 2,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                    backgroundColor: i === cursor || pressed ? colors.surfaceSunken : 'transparent',
                  })}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                      <Highlight text={product.name} query={typing ? query : ''} />
                      {product.prescriptionRequired ? <Badge label={product.schedule} tone="warn" /> : null}
                      {batch ? <ExpiryPill expiry={batch.expiry} compact /> : null}
                    </View>

                    <Highlight text={composition} query={typing ? query : ''} tone="muted" />

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                      <Txt variant="caption" tone="faint" numberOfLines={1}>
                        {productSubtitle({ strength: product.strength, packSize: product.packSize, form: product.form })}
                        {batch ? ` · Batch ${batch.batchNo} · Exp ${fmtExpiry(batch.expiry)}` : ''}
                      </Txt>
                      {field && field !== 'name' ? (
                        <Txt variant="caption" style={{ color: colors.accent }}>
                          · matched on {MATCH_LABEL[field]}
                        </Txt>
                      ) : null}
                    </View>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Txt variant="label" tone="brand">
                      {batch ? money(batch.sellingPrice || batch.mrp) : '—'}
                    </Txt>
                    {showStock ? (
                      <Badge
                        label={onHand > 0 ? `${onHand} in stock` : 'Out of stock'}
                        tone={onHand === 0 ? 'danger' : low ? 'warn' : 'ok'}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}

            {referenceHits.length ? (
              <>
                <View
                  style={{
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    backgroundColor: colors.surfaceAlt,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <Txt variant="caption" tone="faint" style={{ letterSpacing: 1 }}>
                    NOT IN YOUR CATALOGUE — ADD FROM REFERENCE
                  </Txt>
                </View>

                {referenceHits.map((ref) => (
                  <Pressable
                    key={`ref-${ref.name}`}
                    onPress={() => {
                      onPickReference?.(ref);
                      if (clearOnSelect) setQuery('');
                      setOpen(false);
                      setCursor(0);
                    }}
                    style={({ pressed, hovered }: any) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm + 2,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                      backgroundColor: pressed || hovered ? colors.brandSoft : 'transparent',
                    })}
                  >
                    <Ionicons name="add-circle-outline" size={18} color={colors.brand} />
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                        <Highlight text={ref.name} query={query} />
                        {ref.schedule !== 'OTC' && ref.schedule !== 'NA' ? (
                          <Badge label={ref.schedule} tone="warn" />
                        ) : null}
                      </View>
                      <Highlight text={ref.composition} query={query} tone="muted" />
                      <Txt variant="caption" tone="faint" numberOfLines={1}>
                        {ref.manufacturer} · {ref.packSize} · GST {ref.gstRate}%
                      </Txt>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <Txt variant="label" tone="brand">
                        ~{money(ref.mrp)}
                      </Txt>
                      <Txt variant="caption" tone="faint">
                        add to catalogue
                      </Txt>
                    </View>
                  </Pressable>
                ))}
              </>
            ) : null}

            {typing && results.length === 0 && referenceHits.length === 0 ? (
              <Pressable
                onPress={() => {
                  if (onCreateNew) {
                    onCreateNew(query);
                    setOpen(false);
                  }
                }}
                style={{ padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
              >
                <Ionicons name={onCreateNew ? 'add-circle-outline' : 'search'} size={18} color={colors.textFaint} />
                <Txt variant="label" tone="muted">
                  {onCreateNew ? `Add “${query}” as a new product` : `No match for “${query}”`}
                </Txt>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
