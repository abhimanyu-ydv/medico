import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { radius, shadow, spacing } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Product, PurchaseLine, Supplier } from '../domain/types';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { useNav } from '../state/NavContext';
import { commitPurchase, lineTotals, purchaseTotals } from '../services/purchases';
import { autoBatchNo } from '../services/stock';
import { money, toNumber } from '../utils/format';
import { fmtDate, isValidYearMonth, maskExpiryInput, normaliseExpiryInput } from '../utils/dates';
import { uid } from '../utils/id';
import { Screen, Row } from '../components/molecules/Screen';
import { Card, Divider, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Btn, IconBtn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { Badge } from '../components/atoms/Badge';
import { KeyValue } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { Sheet } from '../components/molecules/Sheet';
import { useToast } from '../components/molecules/Toast';
import { ProductSearch } from '../components/organisms/ProductSearch';
import { MedicineRef } from '../domain/medicines';
import { rowToProduct } from '../db/seed';

type DraftLine = PurchaseLine & { key: string };

/** Goods receipt: enter the distributor's invoice, create batches with expiry. */
export function PurchaseScreen() {
  const { db, version } = useDb();
  const { user } = useAuth();
  const nav = useNav();
  const toast = useToast();

  const [supplierId, setSupplierId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [paid, setPaid] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [supplierOpen, setSupplierOpen] = useState(false);

  const suppliers = useMemo(() => db.suppliers.all(), [db, version]);
  const totals = useMemo(() => purchaseTotals(lines), [lines]);
  const recent = useMemo(
    () => [...db.purchases.all()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [db, version],
  );

  const addLine = (product: Product) => {
    const lastBatch = db.batches
      .find((b) => b.productId === product.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    setLines((prev) => [
      ...prev,
      {
        key: uid('line'),
        productId: product.id,
        productName: product.name,
        batchNo: '',
        expiry: '',
        qty: product.unitsPerPack || 1,
        freeQty: 0,
        purchasePrice: lastBatch?.purchasePrice ?? 0,
        mrp: lastBatch?.mrp ?? 0,
        gstRate: product.gstRate,
        discountPct: 0,
      },
    ]);
  };

  /**
   * Medicine picked from the built-in Indian reference list: create it in the
   * shop's catalogue first (pre-filled), then drop it onto the receipt with the
   * reference MRP as a starting point. Everything stays editable on the line.
   */
  const addFromReference = (ref: MedicineRef) => {
    const created = db.products.insert(rowToProduct(ref.row));
    addLine(created);
    setLines((prev) =>
      prev.map((l, i) =>
        i === prev.length - 1 && l.productId === created.id ? { ...l, mrp: ref.mrp } : l,
      ),
    );
    toast.success(`${created.name} added to your catalogue`);
  };

  const patch = (key: string, p: Partial<DraftLine>) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...p } : l)));

  const save = () => {
    if (!user) return;
    const result = commitPurchase(db, {
      supplierId,
      supplierName,
      invoiceNo,
      lines: lines.map(({ key, ...rest }) => rest),
      paid: toNumber(paid, 0),
      notes: notes || undefined,
      user,
    });
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(`Stock received against ${result.purchase.invoiceNo}`);
    setLines([]);
    setInvoiceNo('');
    setPaid('');
    setNotes('');
  };

  return (
    <Screen
      title="Stock entry"
      subtitle="Receive goods — each line creates a batch with its expiry. Only the products are required."
      actions={<Btn title="Add supplier" icon="business-outline" kind="outline" size="sm" onPress={() => setSupplierOpen(true)} />}
    >
      <Row>
        <View style={{ flex: 2, gap: spacing.lg }}>
          <Card
            title="Supplier invoice"
            subtitle="Optional — fill this in if you have the bill, otherwise just enter the stock"
            style={{ zIndex: 1000, elevation: 30 }}
          >
            <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
              <SupplierField
                suppliers={suppliers}
                supplierId={supplierId}
                name={supplierName}
                onPick={(id, n) => {
                  setSupplierId(id);
                  setSupplierName(n);
                }}
                style={{ flex: 1, minWidth: 200 }}
              />
              <Input
                label="Invoice number"
                value={invoiceNo}
                onChangeText={setInvoiceNo}
                placeholder="Auto"
                hint="Leave blank to generate a GRN number"
                autoCapitalize="characters"
                style={{ flex: 1, minWidth: 180 }}
              />
            </View>
          </Card>

          <Card padded style={{ zIndex: 900, elevation: 24 }}>
            <ProductSearch
              label="Add product to this receipt"
              onSelect={addLine}
              showStock
              onCreateNew={() => nav.navigate('product', {})}
              onPickReference={addFromReference}
              placeholder="Search the product you are receiving…"
            />
          </Card>

          {lines.length === 0 ? (
            <Card>
              <EmptyState icon="download-outline" title="No lines yet" message="Search a product above to start entering the distributor's invoice." compact />
            </Card>
          ) : (
            lines.map((line, idx) => {
              const t = lineTotals(line);
              const expiry = normaliseExpiryInput(line.expiry);
              // only complain once all four digits are in — not while typing
              const expiryBad = line.expiry.replace(/\D/g, '').length === 4 && !isValidYearMonth(expiry);
              return (
                <Card key={line.key} title={`${idx + 1}. ${line.productName}`} right={<IconBtn icon="trash-outline" tone="danger" onPress={() => setLines((p) => p.filter((l) => l.key !== line.key))} />}>
                  <Stack gap={spacing.md}>
                    <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                      <Input
                        label="Batch no."
                        value={line.batchNo}
                        onChangeText={(v) => patch(line.key, { batchNo: v })}
                        placeholder={isValidYearMonth(expiry) ? autoBatchNo(expiry) : 'Auto'}
                        hint={line.batchNo.trim() ? undefined : 'Generated from the expiry'}
                        autoCapitalize="characters"
                        style={{ flex: 1, minWidth: 140 }}
                      />
                      <Input
                        label="Expiry (MM/YY)"
                        required
                        value={line.expiry}
                        onChangeText={(v) => patch(line.key, { expiry: maskExpiryInput(v) })}
                        placeholder="04/27"
                        keyboardType="number-pad"
                        maxLength={5}
                        error={expiryBad ? 'Month must be 01–12' : null}
                        style={{ flex: 1, minWidth: 140 }}
                      />
                    </View>

                    <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                      <Input
                        label="Quantity"
                        value={String(line.qty)}
                        onChangeText={(v) => patch(line.key, { qty: toNumber(v, 0) })}
                        keyboardType="number-pad"
                        style={{ flex: 1, minWidth: 100 }}
                      />
                      <Input
                        label="Free qty"
                        value={String(line.freeQty)}
                        onChangeText={(v) => patch(line.key, { freeQty: toNumber(v, 0) })}
                        keyboardType="number-pad"
                        hint="Scheme goods"
                        style={{ flex: 1, minWidth: 100 }}
                      />
                      <Input
                        label="Rate / unit"
                        value={String(line.purchasePrice)}
                        onChangeText={(v) => patch(line.key, { purchasePrice: toNumber(v, 0) })}
                        keyboardType="decimal-pad"
                        style={{ flex: 1, minWidth: 110 }}
                      />
                      <Input
                        label="MRP / unit"
                        value={String(line.mrp)}
                        onChangeText={(v) => patch(line.key, { mrp: toNumber(v, 0) })}
                        keyboardType="decimal-pad"
                        style={{ flex: 1, minWidth: 110 }}
                      />
                    </View>

                    <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap', alignItems: 'center' }}>
                      <Input
                        label="Trade discount %"
                        value={String(line.discountPct)}
                        onChangeText={(v) => patch(line.key, { discountPct: toNumber(v, 0) })}
                        keyboardType="decimal-pad"
                        style={{ width: 140 }}
                      />
                      <Input
                        label="GST %"
                        value={String(line.gstRate)}
                        onChangeText={(v) => patch(line.key, { gstRate: toNumber(v, 0) })}
                        keyboardType="decimal-pad"
                        style={{ width: 100 }}
                      />
                      <View style={{ flex: 1, alignItems: 'flex-end', minWidth: 140 }}>
                        <Txt variant="caption" tone="faint">
                          LINE TOTAL
                        </Txt>
                        <Txt variant="subheading">{money(t.total)}</Txt>
                        {line.mrp > 0 && line.purchasePrice > 0 ? (
                          <Badge
                            label={`Margin ${(((line.mrp - line.purchasePrice) / line.mrp) * 100).toFixed(1)}%`}
                            tone={line.mrp > line.purchasePrice ? 'ok' : 'danger'}
                          />
                        ) : null}
                      </View>
                    </View>
                  </Stack>
                </Card>
              );
            })
          )}
        </View>

        <View style={{ flex: 1, gap: spacing.lg, zIndex: 1 }}>
          <Card title="Receipt summary">
            <Stack gap={spacing.sm}>
              <KeyValue label="Lines" value={String(lines.length)} />
              <KeyValue label="Units received" value={String(totals.units)} />
              <KeyValue label="Taxable" value={money(totals.subtotal)} />
              <KeyValue label="GST" value={money(totals.taxTotal)} />
              <Divider />
              <KeyValue label="Invoice total" value={money(totals.total)} bold tone="brand" />
              <Input label="Amount paid now" value={paid} onChangeText={setPaid} keyboardType="decimal-pad" placeholder="0" />
              {supplierId && totals.total - toNumber(paid, 0) > 0 ? (
                <KeyValue label="Payable to supplier" value={money(totals.total - toNumber(paid, 0))} tone="danger" />
              ) : null}
              <Input label="Notes" value={notes} onChangeText={setNotes} multiline />
              <Btn title="Receive stock" icon="checkmark-circle-outline" full size="lg" onPress={save} disabled={!lines.length} />
            </Stack>
          </Card>

          <Card title="Recent receipts" padded={false}>
            {recent.length === 0 ? (
              <EmptyState icon="time-outline" title="No purchases yet" compact />
            ) : (
              <View>
                {recent.map((p) => (
                  <View key={p.id} style={{ padding: spacing.md, gap: 2 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
                      <Txt variant="label" numberOfLines={1} style={{ flex: 1 }}>
                        {p.invoiceNo}
                      </Txt>
                      <Txt variant="label">{money(p.total)}</Txt>
                    </View>
                    <Txt variant="caption" tone="muted">
                      {p.supplierName} · {fmtDate(p.date)} · {p.lines.length} line(s)
                    </Txt>
                  </View>
                ))}
              </View>
            )}
          </Card>
        </View>
      </Row>

      <SupplierSheet
        visible={supplierOpen}
        onClose={() => setSupplierOpen(false)}
        onCreated={(id, name) => {
          setSupplierId(id);
          setSupplierName(name);
        }}
      />
    </Screen>
  );
}

/**
 * Pick a dealer, or just type one.
 *
 * The list only helps once a store has been running a while — on day one, and
 * every time a new rep walks in, the name simply isn't there yet. So this
 * accepts anything typed and creates the dealer on save; blank means no dealer.
 */
function SupplierField({
  suppliers,
  supplierId,
  name,
  onPick,
  style,
}: {
  suppliers: readonly Supplier[];
  supplierId: string;
  name: string;
  onPick: (id: string, name: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  const typed = name.trim();
  const query = typed.toLowerCase();
  const matches = suppliers.filter((s) => !query || s.name.toLowerCase().includes(query)).slice(0, 6);
  const isNew = typed.length > 0 && !suppliers.some((s) => s.name.trim().toLowerCase() === query);

  const choose = (id: string, chosen: string) => {
    onPick(id, chosen);
    setOpen(false);
  };

  return (
    <View style={[{ zIndex: 1000, elevation: 30 }, style]}>
      <Input
        label="Supplier"
        value={name}
        onChangeText={(t) => {
          onPick('', t); // typing means it is no longer the one that was picked
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // close on the way out, but not before a tap on a row has landed
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        placeholder="Type dealer name — or leave blank"
        icon="business-outline"
        hint={
          isNew
            ? `“${typed}” will be added as a new dealer`
            : typed
              ? undefined
              : 'Leave blank to receive stock without a dealer'
        }
      />

      {open && (matches.length > 0 || isNew || typed) ? (
        <View
          style={[
            {
              position: 'absolute',
              top: 74,
              left: 0,
              right: 0,
              maxHeight: 260,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.md,
              overflow: 'hidden',
              zIndex: 1100,
              elevation: 32,
            },
            shadow.raised,
          ]}
        >
          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {isNew ? (
              <Pressable
                onPress={() => choose('', typed)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  padding: spacing.md,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
                })}
              >
                <Txt variant="label" tone="brand">
                  + Add “{typed}” as a new dealer
                </Txt>
              </Pressable>
            ) : null}

            {matches.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => choose(s.id, s.name)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: spacing.md,
                  padding: spacing.md,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  backgroundColor: pressed || s.id === supplierId ? colors.surfaceSunken : 'transparent',
                })}
              >
                <Txt variant="label" numberOfLines={1} style={{ flex: 1 }}>
                  {s.name}
                </Txt>
                {s.outstanding ? (
                  <Txt variant="caption" tone="danger">
                    Outstanding {money(s.outstanding)}
                  </Txt>
                ) : null}
              </Pressable>
            ))}

            {typed ? (
              <Pressable
                onPress={() => choose('', '')}
                style={({ pressed }) => ({
                  padding: spacing.md,
                  backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
                })}
              >
                <Txt variant="label" tone="muted">
                  Clear — receive without a dealer
                </Txt>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

function SupplierSheet({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (id: string, name: string) => void }) {
  const { db } = useDb();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '', gstin: '', drugLicenseNo: '', address: '' });

  const save = () => {
    if (!form.name.trim()) {
      toast.error('Supplier name is required');
      return;
    }
    const created = db.suppliers.insert({ ...form, outstanding: 0 });
    onCreated(created.id, created.name);
    toast.success('Supplier added');
    setForm({ name: '', phone: '', gstin: '', drugLicenseNo: '', address: '' });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="New supplier"
      footer={
        <>
          <Btn title="Cancel" kind="ghost" onPress={onClose} />
          <Btn title="Save supplier" onPress={save} />
        </>
      }
    >
      <Input label="Name" required value={form.name} onChangeText={(t) => setForm((f) => ({ ...f, name: t }))} />
      <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
        <Input label="Phone" value={form.phone} onChangeText={(t) => setForm((f) => ({ ...f, phone: t }))} keyboardType="phone-pad" style={{ flex: 1, minWidth: 160 }} />
        <Input label="GSTIN" value={form.gstin} onChangeText={(t) => setForm((f) => ({ ...f, gstin: t }))} autoCapitalize="characters" style={{ flex: 1, minWidth: 160 }} />
      </View>
      <Input label="Drug licence no." value={form.drugLicenseNo} onChangeText={(t) => setForm((f) => ({ ...f, drugLicenseNo: t }))} />
      <Input label="Address" value={form.address} onChangeText={(t) => setForm((f) => ({ ...f, address: t }))} multiline />
    </Sheet>
  );
}
