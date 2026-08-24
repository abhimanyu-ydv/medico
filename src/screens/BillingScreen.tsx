import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { Batch, Payment, Product, Sale } from '../domain/types';
import { useDb } from '../state/DbContext';
import { useCart } from '../state/CartContext';
import { useAuth } from '../state/AuthContext';
import { useNav } from '../state/NavContext';
import { commitSale, holdSale } from '../services/billing';
import { stockOnHand, substitutes } from '../services/stock';
import { money, round2, stripsOf, toNumber } from '../utils/format';
import { fmtExpiry } from '../utils/dates';
import { Txt } from '../components/atoms/Txt';
import { Btn, IconBtn } from '../components/atoms/Btn';
import { Card, Divider, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Badge } from '../components/atoms/Badge';
import { Segmented } from '../components/atoms/Select';
import { Stepper } from '../components/molecules/Stepper';
import { KeyValue } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { useToast } from '../components/molecules/Toast';
import { ProductSearch } from '../components/organisms/ProductSearch';
import { BatchPicker } from '../components/organisms/BatchPicker';
import { PatientPicker } from '../components/organisms/PatientPicker';
import { PaymentSheet } from '../components/organisms/PaymentSheet';
import { ShareBillSheet } from '../components/organisms/ShareBillSheet';
import { ExpiryPill } from '../components/organisms/ExpiryPill';

/**
 * The counter screen. Left: search + cart. Right: patient, discount, totals.
 * On phones the totals collapse into a sticky footer bar.
 */
export function BillingScreen() {
  const { colors, isDesktop } = useTheme();
  const { db, version } = useDb();
  const cart = useCart();
  const { user } = useAuth();
  const nav = useNav();
  const toast = useToast();

  const [batchFor, setBatchFor] = useState<{ product: Product; key: string } | null>(null);
  const [patientOpen, setPatientOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [focusToken, setFocusToken] = useState(0);

  /**
   * Counter shortcuts. A busy till is worked with both hands on the keyboard —
   * reaching for the mouse between every customer is what slows a queue down.
   * F2 goes back to the search box, F4 opens payment, Esc drops what's open.
   */
  React.useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        setFocusToken((n) => n + 1);
      } else if (e.key === 'F3') {
        e.preventDefault();
        setPatientOpen(true);
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (!cart.isEmpty) setPayOpen(true);
      } else if (e.key === 'Escape') {
        setPayOpen(false);
        setPatientOpen(false);
        setBatchFor(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cart.isEmpty]);

  const addProduct = (product: Product) => {
    const already = cart.items.some((i) => i.product.id === product.id);
    const result = cart.add(product);
    if (!result.ok) {
      toast.error(result.message ?? 'Could not add');
      const alts = substitutes(db, product);
      if (alts.length) toast.info(`Try substitute: ${alts.map((a) => a.name).join(', ')}`);
      return;
    }
    if (result.message) toast.info(result.message);
    else if (!already) toast.success(`${product.name} added`);
  };

  const lastCompleted = useMemo(() => {
    return [...db.sales.find((s) => s.status === 'completed')].sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [db, version]);

  const recentProducts = useMemo(() => {
    const seen = new Set<string>();
    const out: Product[] = [];
    const sales = [...db.sales.find((s) => s.status === 'completed')].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
    for (const sale of sales) {
      for (const line of sale.lines) {
        if (seen.has(line.productId)) continue;
        const product = db.products.byId(line.productId);
        if (!product?.active) continue;
        if (stockOnHand(db, product.id) <= 0) continue;
        seen.add(product.id);
        out.push(product);
        if (out.length >= 8) return out;
      }
    }
    return out;
  }, [db, version]);

  const replayLast = () => {
    if (!lastCompleted) {
      toast.error('No previous bill to repeat');
      return;
    }
    if (!cart.isEmpty) {
      toast.error('Clear the counter first');
      return;
    }
    let added = 0;
    for (const line of lastCompleted.lines) {
      const qty = line.qty - line.returnedQty;
      if (qty <= 0) continue;
      const product = db.products.byId(line.productId);
      if (!product) continue;
      const result = cart.add(product, undefined, qty);
      if (result.ok) added += 1;
    }
    if (lastCompleted.customerId) {
      const customer = db.customers.byId(lastCompleted.customerId);
      if (customer) cart.setCustomer(customer);
    }
    if (!added) toast.error('Nothing from that bill is still in stock');
    else toast.success(`Reloaded ${lastCompleted.invoiceNo}`);
  };

  const checkout = (payments: Payment[], meta: { due: number; change: number }) => {
    if (!user) return;
    const isCredit = payments.some((p) => p.method === 'credit');
    if (isCredit && !cart.customer) {
      toast.error('Attach a patient before selling on credit');
      return;
    }

    const result = commitSale(db, {
      items: cart.items,
      payments,
      billDiscountType: cart.discount.type,
      billDiscountValue: cart.discount.value,
      customer: cart.customer,
      doctorName: cart.doctorName || undefined,
      prescriptionRef: cart.prescriptionRef || undefined,
      notes: cart.notes || undefined,
      user,
      allowDue: isCredit,
    });

    if (!result.ok || !result.sale) {
      toast.error(result.message ?? 'Could not save the bill');
      return;
    }

    setPayOpen(false);
    setLastSale(result.sale);
    setShareOpen(true);
    cart.clear();
    toast.success(
      `${result.sale.invoiceNo} saved${meta.change > 0 ? ` · return ${money(meta.change)} change` : ''}`,
    );
  };

  const hold = () => {
    if (!user || cart.isEmpty) return;
    const result = holdSale(db, {
      items: cart.items,
      billDiscountType: cart.discount.type,
      billDiscountValue: cart.discount.value,
      customer: cart.customer,
      doctorName: cart.doctorName || undefined,
      prescriptionRef: cart.prescriptionRef || undefined,
      notes: cart.notes || undefined,
      user,
    });
    if (result.ok) {
      toast.success(`Bill parked as ${result.sale?.invoiceNo}`);
      cart.clear();
    } else toast.error(result.message ?? 'Could not hold this bill');
  };

  /* ── cart lines ─────────────────────────────────────────────── */

  const CartLines = (
    <Card
      title="Items"
      subtitle={cart.isEmpty ? undefined : `${cart.items.length} line(s) · ${cart.totals.unitCount} unit(s)`}
      padded={false}
      style={{ zIndex: 1 }}
    >
      {cart.isEmpty ? (
        <EmptyState
          icon="cart-outline"
          title="Nothing on this bill yet"
          message="Search a medicine above — try “dolo”, “paracetamol” or scan a barcode."
        />
      ) : (
        <View>
          {cart.items.map((item) => {
            const lineTotal = round2(item.rate * item.qty * (1 - item.discountPct / 100));
            const live = db.batches.byId(item.batch.id);
            const short = live && live.qty < item.qty;
            // this line can grow to whatever the shelf holds, not just its own
            // batch — the rest spills onto the next batch's line
            const onOtherLines = cart.items
              .filter((i) => i.product.id === item.product.id && i.key !== item.key)
              .reduce((s, i) => s + i.qty, 0);
            const sellable = Math.max(0, stockOnHand(db, item.product.id) - onOtherLines);
            const spills = !!live && sellable > live.qty;
            // tablets and capsules come off a strip; a bottle or a tube does not
            const perStrip = item.product.loose ? item.product.unitsPerPack : 1;
            return (
              <View
                key={item.key}
                style={{
                  padding: spacing.md,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  gap: spacing.sm,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Txt variant="label">{item.product.name}</Txt>
                      {item.product.strength ? <Badge label={item.product.strength} tone="neutral" /> : null}
                      {item.product.prescriptionRequired ? <Badge label={item.product.schedule} tone="warn" icon="medical" /> : null}
                      {short ? <Badge label="Stock changed" tone="danger" /> : null}
                    </View>
                    <Pressable onPress={() => setBatchFor({ product: item.product, key: item.key })}>
                      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Txt variant="caption" tone="muted">
                          Batch {item.batch.batchNo} · Exp {fmtExpiry(item.batch.expiry)}
                        </Txt>
                        <ExpiryPill expiry={item.batch.expiry} compact />
                        <Txt variant="caption" tone="brand">
                          change
                        </Txt>
                      </View>
                    </Pressable>
                  </View>
                  <IconBtn icon="close-circle-outline" tone="danger" onPress={() => cart.remove(item.key)} label="Remove" />
                </View>

                <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <View style={{ gap: 4 }}>
                    <Txt variant="caption" tone="faint">
                      QTY
                    </Txt>
                    <Stepper
                      value={item.qty}
                      onChange={(n) => cart.setQty(item.key, n)}
                      min={1}
                      max={db.settings.allowNegativeStock ? 99999 : sellable}
                      size="sm"
                    />
                    {perStrip > 1 ? (
                      <Txt variant="caption" tone="faint">
                        {stripsOf(item.qty, perStrip)}
                      </Txt>
                    ) : null}
                    {spills ? (
                      <Txt variant="caption" tone="faint">
                        {live!.qty} in this batch · {sellable} on the shelf
                      </Txt>
                    ) : null}
                  </View>

                  {perStrip > 1 ? (
                    <View style={{ gap: 4 }}>
                      <Txt variant="caption" tone="faint">
                        STRIPS
                      </Txt>
                      <Btn
                        title={`+1 strip (${perStrip})`}
                        icon="add-outline"
                        kind="outline"
                        size="sm"
                        onPress={() => cart.setQty(item.key, item.qty + perStrip)}
                      />
                    </View>
                  ) : null}

                  <Input
                    label="Rate"
                    value={String(item.rate)}
                    onChangeText={(t) => cart.setRate(item.key, toNumber(t, 0))}
                    keyboardType="decimal-pad"
                    style={{ width: 96 }}
                  />
                  <Input
                    label="Disc %"
                    value={String(item.discountPct)}
                    onChangeText={(t) => cart.setLineDiscount(item.key, toNumber(t, 0))}
                    keyboardType="decimal-pad"
                    style={{ width: 84 }}
                  />
                  <View style={{ flex: 1, alignItems: 'flex-end', minWidth: 90 }}>
                    <Txt variant="caption" tone="faint">
                      AMOUNT
                    </Txt>
                    <Txt variant="subheading">{money(lineTotal)}</Txt>
                    {item.batch.mrp > item.rate ? (
                      <Txt variant="caption" tone="ok">
                        saves {money((item.batch.mrp - item.rate) * item.qty)}
                      </Txt>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );

  /* ── right column ───────────────────────────────────────────── */

  const patient = cart.customer;

  const Summary = (
    <Stack gap={spacing.lg}>
      <Card title="Patient" padded>
        {patient ? (
          <Stack gap={spacing.sm}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Txt variant="label">{patient.name}</Txt>
                <Txt variant="caption" tone="muted">
                  {patient.patientId} · {patient.phone}
                </Txt>
              </View>
              <IconBtn icon="swap-horizontal-outline" onPress={() => setPatientOpen(true)} label="Change" />
              <IconBtn icon="close" onPress={() => cart.setCustomer(null)} label="Detach" />
            </View>
            {patient.allergies ? (
              <View style={{ padding: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.dangerSoft, flexDirection: 'row', gap: 6 }}>
                <Ionicons name="warning" size={14} color={colors.danger} />
                <Txt variant="caption" tone="danger" style={{ flex: 1 }}>
                  Allergic to {patient.allergies}
                </Txt>
              </View>
            ) : null}
            {patient.creditBalance > 0 ? <Badge label={`Khata due ${money(patient.creditBalance)}`} tone="warn" /> : null}
          </Stack>
        ) : (
          <Btn title="Attach patient" icon="person-add-outline" kind="outline" onPress={() => setPatientOpen(true)} full />
        )}
      </Card>

      {cart.needsPrescription && patient ? (
        <Card flat style={{ backgroundColor: colors.warnSoft, borderColor: 'transparent' }}>
          <Stack gap={spacing.sm}>
            <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
              <Ionicons name="medical-outline" size={16} color={colors.warn} />
              <Txt variant="label" tone="warn">
                Prescription required
              </Txt>
            </View>
            <Input label="Doctor name" value={cart.doctorName} onChangeText={cart.setDoctorName} placeholder="Dr. …" />
            <Input
              label="Prescription reference"
              value={cart.prescriptionRef}
              onChangeText={cart.setPrescriptionRef}
              placeholder="Rx number / clinic slip"
            />
          </Stack>
        </Card>
      ) : null}

      <Card title="Discount">
        <Stack gap={spacing.md}>
          <Segmented
            value={cart.discount.type}
            options={[
              { value: 'percent', label: 'Percent %' },
              { value: 'amount', label: 'Flat ₹' },
            ]}
            onChange={(type) => cart.setDiscount({ ...cart.discount, type })}
          />
          <Input
            value={String(cart.discount.value || '')}
            onChangeText={(t) => cart.setDiscount({ ...cart.discount, value: toNumber(t, 0) })}
            keyboardType="decimal-pad"
            placeholder="0"
            suffix={cart.discount.type === 'percent' ? '%' : '₹'}
          />
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
            {[5, 10, 15].map((v) => (
              <Btn key={v} title={`${v}%`} size="sm" kind="secondary" onPress={() => cart.setDiscount({ type: 'percent', value: v })} />
            ))}
            <Btn title="Clear" size="sm" kind="ghost" onPress={() => cart.setDiscount({ type: 'percent', value: 0 })} />
          </View>
        </Stack>
      </Card>

      <Card title="Bill summary">
        <Stack gap={spacing.sm}>
          <KeyValue label="Sub total (MRP)" value={money(cart.totals.subtotal)} />
          {cart.totals.lineDiscountTotal > 0 ? (
            <KeyValue label="Item discounts" value={`-${money(cart.totals.lineDiscountTotal)}`} tone="ok" />
          ) : null}
          {cart.totals.billDiscountAmount > 0 ? (
            <KeyValue label="Bill discount" value={`-${money(cart.totals.billDiscountAmount)}`} tone="ok" />
          ) : null}
          <KeyValue label="Taxable value" value={money(cart.totals.taxableTotal)} />
          <KeyValue label={`CGST`} value={money(cart.totals.cgst)} />
          <KeyValue label={`SGST`} value={money(cart.totals.sgst)} />
          {cart.totals.roundOff !== 0 ? <KeyValue label="Round off" value={money(cart.totals.roundOff)} /> : null}
          <Divider />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt variant="subheading">Total</Txt>
            <Txt variant="title" tone="brand">
              {money(cart.totals.total)}
            </Txt>
          </View>
          {cart.totals.savings > 0 ? (
            <Txt variant="caption" tone="ok">
              Customer saves {money(cart.totals.savings)} on this bill
            </Txt>
          ) : null}
        </Stack>
      </Card>

      <Stack gap={spacing.sm}>
        <Btn
          title={`Take payment · ${money(cart.totals.total)}`}
          icon="card-outline"
          size="lg"
          full
          disabled={cart.isEmpty}
          onPress={() => setPayOpen(true)}
        />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Btn title="Hold bill" icon="pause-outline" kind="secondary" onPress={hold} disabled={cart.isEmpty} style={{ flex: 1 }} full />
          <Btn
            title="Clear"
            icon="trash-outline"
            kind="ghost"
            onPress={() => {
              if (cart.isEmpty) return;
              if (Platform.OS === 'web') {
                if (window.confirm('Clear this bill? Items will be dropped.')) cart.clear();
                return;
              }
              Alert.alert('Clear this bill?', 'All lines on the counter will be dropped.', [
                { text: 'Keep', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: cart.clear },
              ]);
            }}
            disabled={cart.isEmpty}
            style={{ flex: 1 }}
            full
          />
        </View>
      </Stack>
    </Stack>
  );

  return (
    <>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: spacing.lg, alignItems: 'flex-start' }}>
          <View style={{ flex: isDesktop ? 2 : undefined, width: isDesktop ? undefined : '100%', gap: spacing.lg, zIndex: 20 }}>
            <Card padded style={{ zIndex: 900, elevation: 24 }}>
              <ProductSearch
                onSelect={addProduct}
                autoFocus={isDesktop}
                onCreateNew={() => nav.navigate('product', {})}
                focusToken={focusToken}
              />
              {recentProducts.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
                  {recentProducts.map((p) => (
                    <Btn
                      key={p.id}
                      title={p.name}
                      size="sm"
                      kind="secondary"
                      onPress={() => addProduct(p)}
                    />
                  ))}
                  {lastCompleted ? (
                    <Btn title="Repeat last bill" size="sm" kind="outline" icon="refresh-outline" onPress={replayLast} />
                  ) : null}
                </View>
              ) : lastCompleted ? (
                <Btn title="Repeat last bill" size="sm" kind="outline" icon="refresh-outline" onPress={replayLast} style={{ marginTop: spacing.sm }} />
              ) : null}
              {isDesktop ? (
                <Txt variant="caption" tone="faint" style={{ marginTop: spacing.xs }}>
                  F2 search · F3 patient · F4 payment · Esc close
                </Txt>
              ) : null}
            </Card>
            {CartLines}
          </View>
          <View
            style={{
              flex: isDesktop ? 1 : undefined,
              width: isDesktop ? undefined : '100%',
              minWidth: isDesktop ? 320 : undefined,
              zIndex: 1,
            }}
          >
            {Summary}
          </View>
        </View>
      </ScrollView>

      <BatchPicker
        visible={!!batchFor}
        product={batchFor?.product ?? null}
        selectedBatchId={cart.items.find((i) => i.key === batchFor?.key)?.batch.id}
        onSelect={(batch: Batch) => batchFor && cart.changeBatch(batchFor.key, batch)}
        onClose={() => setBatchFor(null)}
      />
      <PatientPicker visible={patientOpen} onClose={() => setPatientOpen(false)} onSelect={cart.setCustomer} />
      <PaymentSheet
        visible={payOpen}
        payable={cart.totals.total}
        onClose={() => setPayOpen(false)}
        onConfirm={(payments, meta) => checkout(payments, meta)}
      />
      <ShareBillSheet
        visible={shareOpen}
        sale={lastSale}
        onClose={() => setShareOpen(false)}
        title="Bill saved — send it across"
      />
    </>
  );
}
