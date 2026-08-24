import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { Payment, Product, ReturnKind, Sale } from '../domain/types';
import { PAYMENT_OPTIONS, RETURN_REASONS } from '../domain/defaults';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { createReturn, linkExchange, refundForLine, returnEligibility, returnableQty } from '../services/returns';
import { CartItem, cartKey, commitSale, defaultBatchFor } from '../services/billing';
import { computeBill } from '../services/pricing';
import { contains } from '../utils/search';
import { money, round2 } from '../utils/format';
import { fmtDate, fmtDateTime } from '../utils/dates';
import { Screen, Row } from '../components/molecules/Screen';
import { Card, Divider, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Select, Segmented } from '../components/atoms/Select';
import { Btn, IconBtn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { Badge } from '../components/atoms/Badge';
import { Stepper } from '../components/molecules/Stepper';
import { KeyValue } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { useToast } from '../components/molecules/Toast';
import { ProductSearch } from '../components/organisms/ProductSearch';
import { PaymentSheet } from '../components/organisms/PaymentSheet';
import { ExpiryPill } from '../components/organisms/ExpiryPill';

type LineDraft = { qty: number; restock: boolean };

/**
 * Returns, exchanges and credit notes.
 *
 * Flow: find the original bill → pick lines and quantities → decide whether
 * the goods go back on the shelf → refund, exchange for other items, or issue
 * a credit note against the patient's account.
 */
export function ReturnsScreen() {
  const { colors } = useTheme();
  const { db, version } = useDb();
  const { user } = useAuth();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [sale, setSale] = useState<Sale | null>(null);
  const [drafts, setDrafts] = useState<Record<number, LineDraft>>({});
  const [kind, setKind] = useState<ReturnKind>('refund');
  const [reason, setReason] = useState('wrong-medicine');
  const [refundMethod, setRefundMethod] = useState<Payment['method']>('cash');
  const [swapItems, setSwapItems] = useState<CartItem[]>([]);
  const [payOpen, setPayOpen] = useState(false);

  const matches = useMemo(() => {
    if (!query.trim()) {
      return [...db.sales.all()]
        .filter((s) => s.status === 'completed' || s.status === 'partially-returned')
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8);
    }
    return db.sales
      .find((s) => contains(query, s.invoiceNo, s.customerPhone, s.customerName, s.patientId))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 12);
  }, [db, version, query]);

  const live = sale ? db.sales.byId(sale.id) ?? sale : null;
  const eligibility = live ? returnEligibility(db, live) : null;

  const refundTotal = useMemo(() => {
    if (!live) return 0;
    return round2(
      Object.entries(drafts).reduce((sum, [idx, d]) => sum + (d.qty > 0 ? refundForLine(live, Number(idx), d.qty) : 0), 0),
    );
  }, [live, drafts]);

  const swapTotals = useMemo(
    () =>
      computeBill(
        swapItems.map((i) => ({ qty: i.qty, rate: i.rate, mrp: i.batch.mrp, discountPct: i.discountPct, gstRate: i.product.gstRate })),
        { billDiscountType: 'percent', billDiscountValue: 0, settings: db.settings },
      ),
    [swapItems, db.settings],
  );

  const balance = round2(swapTotals.total - refundTotal);

  const reset = () => {
    setSale(null);
    setDrafts({});
    setSwapItems([]);
    setKind('refund');
    setQuery('');
  };

  const DEFAULT_LINE: LineDraft = { qty: 0, restock: true };

  const setLine = (idx: number, patch: Partial<LineDraft>) =>
    setDrafts((prev) => ({ ...prev, [idx]: { ...DEFAULT_LINE, ...prev[idx], ...patch } }));

  const addSwap = (product: Product) => {
    const batch = defaultBatchFor(db, product.id);
    if (!batch) {
      toast.error(`${product.name} is out of stock`);
      return;
    }
    const key = cartKey(product.id, batch.id);
    setSwapItems((prev) =>
      prev.some((i) => i.key === key)
        ? prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        : [...prev, { key, product, batch, qty: 1, rate: batch.sellingPrice || batch.mrp, discountPct: 0 }],
    );
  };

  const submit = (payments?: Payment[]) => {
    if (!user || !live) return;
    const lines = Object.entries(drafts)
      .filter(([, d]) => d.qty > 0)
      .map(([idx, d]) => ({ saleLineIndex: Number(idx), qty: d.qty, restock: d.restock }));

    const reasonLabel = RETURN_REASONS.find((r) => r.value === reason)?.label ?? reason;
    const result = createReturn(db, {
      saleId: live.id,
      lines,
      kind,
      refundMethod: kind === 'refund' ? refundMethod : undefined,
      reason: reasonLabel,
      user,
    });

    if (!result.ok) {
      toast.error(result.message);
      return;
    }

    if (kind === 'exchange' && swapItems.length) {
      const saleResult = commitSale(db, {
        items: swapItems,
        payments: payments ?? [],
        billDiscountType: 'percent',
        billDiscountValue: 0,
        customer: live.customerId ? db.customers.byId(live.customerId) ?? null : null,
        user,
        notes: `Exchange against ${live.invoiceNo} (${result.doc.returnNo})`,
        exchangeForReturnId: result.doc.id,
        allowDue: true,
      });
      if (saleResult.ok && saleResult.sale) {
        linkExchange(db, result.doc.id, saleResult.sale.id);
        toast.success(`Exchanged — new bill ${saleResult.sale.invoiceNo}`);
      } else {
        toast.warn(saleResult.message ?? 'Return saved, but the replacement bill failed');
      }
    } else {
      toast.success(
        kind === 'credit-note'
          ? `Credit note ${result.doc.returnNo} for ${money(result.doc.refundTotal)}`
          : `Refunded ${money(result.doc.refundTotal)} · ${result.doc.returnNo}`,
      );
    }

    setPayOpen(false);
    reset();
  };

  const handleSubmit = () => {
    if (!Object.values(drafts).some((d) => d.qty > 0)) {
      toast.error('Select at least one item to return');
      return;
    }
    if (kind === 'exchange' && balance > 0.01) {
      setPayOpen(true);
      return;
    }
    submit([]);
  };

  /* ── bill finder ────────────────────────────────────────────── */

  if (!live) {
    return (
      <Screen title="Returns & exchange" subtitle="Find the original bill to start a return">
        <Card padded>
          <Stack gap={spacing.md}>
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="Invoice number, patient mobile or name"
              icon="search"
              autoFocus
            />
            {matches.length === 0 ? (
              <EmptyState icon="receipt-outline" title="No bill found" message="Check the invoice number or search by the patient's mobile." compact />
            ) : (
              matches.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => {
                    setSale(s);
                    setDrafts({});
                  }}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    padding: spacing.md,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: pressed ? colors.surfaceSunken : colors.surface,
                  })}
                >
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Txt variant="label">{s.invoiceNo}</Txt>
                      {s.status !== 'completed' ? <Badge label={s.status} tone="warn" /> : null}
                    </View>
                    <Txt variant="caption" tone="muted">
                      {s.customerName ?? 'Walk-in'} · {fmtDateTime(s.date)} · {s.lines.length} item(s)
                    </Txt>
                  </View>
                  <Txt variant="label">{money(s.total)}</Txt>
                  <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
                </Pressable>
              ))
            )}
          </Stack>
        </Card>
      </Screen>
    );
  }

  /* ── return builder ─────────────────────────────────────────── */

  return (
    <Screen
      title={`Return against ${live.invoiceNo}`}
      subtitle={`${live.customerName ?? 'Walk-in customer'} · billed ${fmtDate(live.date)} · ${money(live.total)}`}
      actions={<Btn title="Choose another bill" icon="arrow-back" kind="ghost" size="sm" onPress={reset} />}
    >
      {!eligibility?.ok ? (
        <Card flat style={{ backgroundColor: colors.dangerSoft, borderColor: 'transparent', marginBottom: spacing.lg }}>
          <Txt variant="label" tone="danger">
            {eligibility?.message}
          </Txt>
        </Card>
      ) : null}

      <Row>
        <View style={{ flex: 2, gap: spacing.lg }}>
          <Card title="Items on this bill" subtitle="Set the quantity coming back" padded={false}>
            {live.lines.map((line, idx) => {
              const max = returnableQty(live, idx);
              const draft = drafts[idx] ?? { qty: 0, restock: true };
              return (
                <View key={`${line.productId}-${idx}`} style={{ padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm, opacity: max === 0 ? 0.5 : 1 }}>
                  <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt variant="label">{line.name}</Txt>
                      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Txt variant="caption" tone="muted">
                          Batch {line.batchNo} · sold {line.qty} @ {money(line.rate)}
                        </Txt>
                        <ExpiryPill expiry={line.expiry} compact />
                        {line.returnedQty > 0 ? <Badge label={`${line.returnedQty} already returned`} tone="warn" /> : null}
                      </View>
                    </View>
                    <Txt variant="label">{money(line.lineTotal)}</Txt>
                  </View>

                  {max > 0 ? (
                    <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Stepper value={draft.qty} onChange={(q) => setLine(idx, { qty: q })} min={0} max={max} size="sm" />
                      <Txt variant="caption" tone="faint">
                        of {max} returnable
                      </Txt>
                      <Pressable
                        onPress={() => setLine(idx, { restock: !draft.restock })}
                        style={{
                          flexDirection: 'row',
                          gap: 6,
                          alignItems: 'center',
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.xs + 2,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: draft.restock ? colors.ok : colors.border,
                          backgroundColor: draft.restock ? colors.okSoft : 'transparent',
                        }}
                      >
                        <Ionicons name={draft.restock ? 'checkbox' : 'square-outline'} size={14} color={draft.restock ? colors.ok : colors.textMuted} />
                        <Txt variant="caption" tone={draft.restock ? 'ok' : 'muted'}>
                          Put back in stock
                        </Txt>
                      </Pressable>
                      {draft.qty > 0 ? (
                        <Txt variant="label" tone="brand" style={{ marginLeft: 'auto' }}>
                          refund {money(refundForLine(live, idx, draft.qty))}
                        </Txt>
                      ) : null}
                    </View>
                  ) : (
                    <Badge label="Fully returned" tone="neutral" />
                  )}
                </View>
              );
            })}
          </Card>

          {kind === 'exchange' ? (
            <Card title="Replacement items" subtitle="What the customer is taking instead" style={{ zIndex: 900, elevation: 24 }}>
              <Stack gap={spacing.md}>
                <ProductSearch onSelect={addSwap} placeholder="Search the replacement medicine…" />
                {swapItems.length === 0 ? (
                  <EmptyState icon="swap-horizontal-outline" title="No replacement items yet" compact />
                ) : (
                  swapItems.map((item) => (
                    <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                      <View style={{ flex: 1 }}>
                        <Txt variant="label">{item.product.name}</Txt>
                        <Txt variant="caption" tone="muted">
                          Batch {item.batch.batchNo} · {money(item.rate)} each
                        </Txt>
                      </View>
                      <Stepper
                        value={item.qty}
                        onChange={(q) => setSwapItems((prev) => (q <= 0 ? prev.filter((i) => i.key !== item.key) : prev.map((i) => (i.key === item.key ? { ...i, qty: q } : i))))}
                        min={0}
                        max={item.batch.qty}
                        size="sm"
                      />
                      <Txt variant="label" style={{ width: 88, textAlign: 'right' }}>
                        {money(item.rate * item.qty)}
                      </Txt>
                      <IconBtn icon="close" tone="danger" onPress={() => setSwapItems((p) => p.filter((i) => i.key !== item.key))} />
                    </View>
                  ))
                )}
              </Stack>
            </Card>
          ) : null}
        </View>

        <View style={{ flex: 1, gap: spacing.lg, zIndex: 1 }}>
          <Card title="Return type">
            <Stack gap={spacing.md}>
              <Segmented
                value={kind}
                options={[
                  { value: 'refund', label: 'Refund' },
                  { value: 'exchange', label: 'Exchange' },
                  { value: 'credit-note', label: 'Credit' },
                ]}
                onChange={(v) => setKind(v as ReturnKind)}
              />
              <Select label="Reason" value={reason} options={RETURN_REASONS} onChange={setReason} />
              {kind === 'refund' ? (
                <Select
                  label="Refund via"
                  value={refundMethod}
                  options={PAYMENT_OPTIONS.filter((o) => o.value !== 'credit').map((o) => ({ value: o.value, label: o.label }))}
                  onChange={(v) => setRefundMethod(v as Payment['method'])}
                />
              ) : null}
              {kind === 'credit-note' && !live.customerId ? (
                <Txt variant="caption" tone="danger">
                  This bill has no patient attached — a credit note cannot be stored against an account.
                </Txt>
              ) : null}
            </Stack>
          </Card>

          <Card title="Settlement">
            <Stack gap={spacing.sm}>
              <KeyValue label="Return value" value={money(refundTotal)} tone="brand" bold />
              {kind === 'exchange' ? (
                <>
                  <KeyValue label="Replacement items" value={money(swapTotals.total)} />
                  <Divider />
                  <KeyValue
                    label={balance >= 0 ? 'Customer pays' : 'Refund to customer'}
                    value={money(Math.abs(balance))}
                    tone={balance >= 0 ? 'danger' : 'ok'}
                    bold
                  />
                </>
              ) : null}
              <Divider />
              <Btn
                title={kind === 'exchange' ? 'Complete exchange' : kind === 'credit-note' ? 'Issue credit note' : 'Refund now'}
                icon="checkmark-circle-outline"
                size="lg"
                full
                disabled={!eligibility?.ok || refundTotal <= 0}
                onPress={handleSubmit}
              />
              <Txt variant="caption" tone="faint">
                Damaged or opened goods should be unticked from “put back in stock” — they are refunded but written off.
              </Txt>
            </Stack>
          </Card>
        </View>
      </Row>

      <PaymentSheet
        visible={payOpen}
        payable={Math.max(0, balance)}
        onClose={() => setPayOpen(false)}
        onConfirm={(payments) => submit(payments)}
        confirmLabel="Complete exchange"
      />
    </Screen>
  );
}
