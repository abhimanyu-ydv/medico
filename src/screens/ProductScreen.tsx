import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../theme/tokens';
import { Batch, Product, ProductCategory, ProductForm, ScheduleType } from '../domain/types';
import { CATEGORY_OPTIONS, FORM_OPTIONS, GST_OPTIONS, SCHEDULE_OPTIONS } from '../domain/defaults';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { useNav, useParams } from '../state/NavContext';
import { allBatches, autoBatchNo, resolveBatchNo, stockOnHand, substitutes } from '../services/stock';
import { applyStockDelta } from '../services/stock';
import { money, toNumber } from '../utils/format';
import { fmtExpiry, isValidYearMonth, maskExpiryInput, normaliseExpiryInput } from '../utils/dates';
import { Screen, Row } from '../components/molecules/Screen';
import { Card, Divider, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Select } from '../components/atoms/Select';
import { Btn, IconBtn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { Badge } from '../components/atoms/Badge';
import { Sheet } from '../components/molecules/Sheet';
import { Column, KeyValue, Table } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { useToast } from '../components/molecules/Toast';
import { ExpiryPill } from '../components/organisms/ExpiryPill';

type Draft = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

const blank = (defaultReorder: number): Draft => ({
  name: '',
  composition: '',
  manufacturer: '',
  category: 'medicine',
  form: 'tablet',
  strength: '',
  packSize: '',
  unitsPerPack: 1,
  loose: false,
  hsn: '3004',
  gstRate: 12,
  schedule: 'OTC',
  prescriptionRequired: false,
  rack: '',
  barcode: '',
  reorderLevel: defaultReorder,
  active: true,
});

/** Create/edit a catalogue product and manage its batches. */
export function ProductScreen() {
  const { db, version } = useDb();
  const { user, can } = useAuth();
  const nav = useNav();
  const toast = useToast();
  const { id } = useParams<{ id: string }>();

  const existing = id ? db.products.byId(id) : undefined;
  const [draft, setDraft] = useState<Draft>(existing ? { ...existing } : blank(db.settings.defaultReorderLevel));
  const [batchOpen, setBatchOpen] = useState(false);
  const [editBatch, setEditBatch] = useState<Batch | null>(null);

  const batches = useMemo(() => (existing ? allBatches(db, existing.id) : []), [db, version, existing?.id]);
  const onHand = useMemo(() => (existing ? stockOnHand(db, existing.id) : 0), [db, version, existing?.id]);
  const alts = useMemo(() => (existing ? substitutes(db, existing) : []), [db, version, existing?.id]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const save = () => {
    if (!draft.name.trim()) {
      toast.error('Product name is required');
      return;
    }
    if (existing) {
      db.products.update(existing.id, draft);
      toast.success('Product updated');
    } else {
      const created = db.products.insert(draft);
      toast.success('Product added to catalogue');
      nav.go('product');
      nav.navigate('product', { id: created.id });
    }
  };

  const columns: Column<Batch>[] = [
    {
      key: 'batch',
      title: 'Batch',
      flex: 2,
      render: (b) => (
        <View style={{ gap: 2 }}>
          <Txt variant="label">{b.batchNo}</Txt>
          <Txt variant="caption" tone="faint">
            Exp {fmtExpiry(b.expiry)}
          </Txt>
        </View>
      ),
    },
    { key: 'expiry', title: 'Status', flex: 1, render: (b) => <ExpiryPill expiry={b.expiry} compact /> },
    { key: 'qty', title: 'Qty', flex: 1, align: 'right', render: (b) => <Txt variant="label">{b.qty}</Txt> },
    { key: 'cost', title: 'Cost', flex: 1, align: 'right', hideOnPhone: true, render: (b) => <Txt tone="muted" variant="label">{money(b.purchasePrice)}</Txt> },
    { key: 'mrp', title: 'MRP', flex: 1, align: 'right', render: (b) => <Txt variant="label">{money(b.mrp)}</Txt> },
    {
      key: 'actions',
      title: '',
      width: 80,
      align: 'right',
      render: (b) => (
        <View style={{ flexDirection: 'row' }}>
          <IconBtn icon="create-outline" onPress={() => setEditBatch(b)} label="Edit batch" />
          {can('delete-records') ? (
            <IconBtn
              icon={b.blocked ? 'lock-closed-outline' : 'lock-open-outline'}
              tone={b.blocked ? 'danger' : 'muted'}
              onPress={() => {
                db.batches.update(b.id, { blocked: !b.blocked });
                toast.info(b.blocked ? 'Batch released for sale' : 'Batch blocked from billing');
              }}
              label="Block"
            />
          ) : null}
        </View>
      ),
    },
  ];

  return (
    <Screen
      title={existing ? existing.name : 'New product'}
      subtitle={existing ? `${onHand} unit(s) in stock across ${batches.length} batch(es)` : 'Add an item to your catalogue'}
      actions={
        <>
          {existing && can('manage-stock') ? <Btn title="Add batch" icon="add" kind="outline" size="sm" onPress={() => setBatchOpen(true)} /> : null}
          <Btn title={existing ? 'Save changes' : 'Create product'} icon="save-outline" size="sm" onPress={save} />
        </>
      }
    >
      <Row>
        <View style={{ flex: 2, gap: spacing.lg }}>
          <Card title="Identity">
            <Stack gap={spacing.md}>
              <Input label="Product name" required value={draft.name} onChangeText={(t) => set('name', t)} placeholder="e.g. Dolo 650" />
              <Input
                label="Composition / salt"
                value={draft.composition ?? ''}
                onChangeText={(t) => set('composition', t)}
                placeholder="e.g. Paracetamol 650 mg"
                hint="Used for substitute suggestions and salt-based search"
              />
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Input label="Manufacturer" value={draft.manufacturer ?? ''} onChangeText={(t) => set('manufacturer', t)} style={{ flex: 1, minWidth: 180 }} />
                <Input label="Barcode" value={draft.barcode ?? ''} onChangeText={(t) => set('barcode', t)} icon="barcode-outline" style={{ flex: 1, minWidth: 160 }} />
              </View>
            </Stack>
          </Card>

          <Card title="Presentation">
            <Stack gap={spacing.md}>
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Select label="Form" value={draft.form} options={FORM_OPTIONS} onChange={(v) => set('form', v as ProductForm)} style={{ flex: 1, minWidth: 160 }} />
                <Input
                  label="Strength"
                  value={draft.strength ?? ''}
                  onChangeText={(t) => set('strength', t)}
                  placeholder="500 mg · 10 mg/5 ml · 2 %"
                  style={{ flex: 1, minWidth: 160 }}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Input
                  label="Pack size"
                  value={draft.packSize ?? ''}
                  onChangeText={(t) => set('packSize', t)}
                  placeholder="15 tablets · 100 ml · 30 g"
                  style={{ flex: 1, minWidth: 160 }}
                />
                <Input
                  label="Units per pack"
                  value={String(draft.unitsPerPack)}
                  onChangeText={(t) => set('unitsPerPack', Math.max(1, toNumber(t, 1)))}
                  keyboardType="number-pad"
                  hint="Tablets in a strip — lets you sell loose units"
                  style={{ width: 150 }}
                />
              </View>
              <Select
                label="Category"
                value={draft.category}
                options={CATEGORY_OPTIONS}
                onChange={(v) => set('category', v as ProductCategory)}
              />
            </Stack>
          </Card>

          <Card title="Compliance & tax">
            <Stack gap={spacing.md}>
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Select
                  label="Drug schedule"
                  value={draft.schedule}
                  options={SCHEDULE_OPTIONS}
                  onChange={(v) => {
                    set('schedule', v as ScheduleType);
                    set('prescriptionRequired', v === 'H' || v === 'H1' || v === 'X');
                  }}
                  style={{ flex: 1, minWidth: 200 }}
                />
                <Select
                  label="GST rate"
                  value={String(draft.gstRate)}
                  options={GST_OPTIONS}
                  onChange={(v) => set('gstRate', toNumber(v, 12))}
                  style={{ flex: 1, minWidth: 180 }}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Input label="HSN code" value={draft.hsn ?? ''} onChangeText={(t) => set('hsn', t)} style={{ flex: 1, minWidth: 140 }} />
                <Input label="Rack / shelf" value={draft.rack ?? ''} onChangeText={(t) => set('rack', t)} placeholder="A-3" style={{ flex: 1, minWidth: 140 }} />
                <Input
                  label="Reorder level"
                  value={String(draft.reorderLevel)}
                  onChangeText={(t) => set('reorderLevel', toNumber(t, 10))}
                  keyboardType="number-pad"
                  hint="Alert when stock falls to this"
                  style={{ width: 150 }}
                />
              </View>
              {draft.prescriptionRequired ? (
                <Badge label="Prescription will be requested at billing" tone="warn" icon="medical" />
              ) : null}
            </Stack>
          </Card>
        </View>

        <View style={{ flex: 1, gap: spacing.lg }}>
          {existing ? (
            <>
              <Card title="Batches" subtitle="Expiry, quantity and pricing" padded={false}>
                <Table
                  columns={columns}
                  rows={batches}
                  keyExtractor={(b) => b.id}
                  minWidth={520}
                  empty={
                    <EmptyState
                      icon="layers-outline"
                      title="No stock received yet"
                      message="Add a batch with its expiry date and quantity."
                      actionLabel="Add batch"
                      onAction={() => setBatchOpen(true)}
                      compact
                    />
                  }
                />
              </Card>

              <Card title="At a glance">
                <Stack gap={spacing.sm}>
                  <KeyValue label="Sellable stock" value={`${onHand} unit(s)`} bold />
                  <KeyValue label="Physical stock" value={`${batches.reduce((s, b) => s + b.qty, 0)} unit(s)`} />
                  <KeyValue label="Stock value (cost)" value={money(batches.reduce((s, b) => s + b.qty * b.purchasePrice, 0))} />
                  <Divider />
                  <KeyValue label="Reorder level" value={String(draft.reorderLevel)} />
                </Stack>
              </Card>

              {alts.length ? (
                <Card title="Substitutes in stock" subtitle="Same composition — offer these when this runs out">
                  <Stack gap={spacing.sm}>
                    {alts.map((a) => (
                      <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                        <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
                          {a.name}
                        </Txt>
                        <Btn title="Open" size="sm" kind="ghost" onPress={() => nav.navigate('product', { id: a.id })} />
                      </View>
                    ))}
                  </Stack>
                </Card>
              ) : null}
            </>
          ) : (
            <Card>
              <EmptyState icon="save-outline" title="Save first" message="Create the product, then add its batches with expiry and quantity." compact />
            </Card>
          )}
        </View>
      </Row>

      <BatchSheet
        visible={batchOpen || !!editBatch}
        batch={editBatch}
        productId={existing?.id}
        onClose={() => {
          setBatchOpen(false);
          setEditBatch(null);
        }}
      />
    </Screen>
  );
}

/** Add or correct a single batch. Also used for physical-count adjustments. */
function BatchSheet({
  visible,
  batch,
  productId,
  onClose,
}: {
  visible: boolean;
  batch: Batch | null;
  productId?: string;
  onClose: () => void;
}) {
  const { db } = useDb();
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    batchNo: '',
    expiry: '',
    qty: '0',
    mrp: '0',
    purchasePrice: '0',
    sellingPrice: '0',
    supplierId: '',
  });

  React.useEffect(() => {
    if (!visible) return;
    setForm(
      batch
        ? {
            batchNo: batch.batchNo,
            expiry: fmtExpiry(batch.expiry), // edit it the way it is printed: 04/27
            qty: String(batch.qty),
            mrp: String(batch.mrp),
            purchasePrice: String(batch.purchasePrice),
            sellingPrice: String(batch.sellingPrice),
            supplierId: batch.supplierId ?? '',
          }
        : { batchNo: '', expiry: '', qty: '0', mrp: '0', purchasePrice: '0', sellingPrice: '0', supplierId: '' },
    );
  }, [visible, batch?.id]);

  const suppliers = db.suppliers.all();

  const save = () => {
    if (!user) return;
    const expiry = normaliseExpiryInput(form.expiry);
    if (!isValidYearMonth(expiry)) {
      toast.error('Enter expiry as MM/YY — e.g. 04/27');
      return;
    }
    const qty = Math.max(0, toNumber(form.qty, 0));
    const mrp = toNumber(form.mrp, 0);
    const payload = {
      batchNo: resolveBatchNo(form.batchNo, expiry),
      expiry,
      mrp,
      purchasePrice: toNumber(form.purchasePrice, 0),
      sellingPrice: toNumber(form.sellingPrice, 0) || mrp,
      supplierId: form.supplierId || undefined,
    };

    if (batch) {
      const delta = qty - batch.qty;
      db.batches.update(batch.id, { ...payload, qty });
      if (delta !== 0) {
        db.movements.insert({
          productId: batch.productId,
          batchId: batch.id,
          delta,
          reason: 'adjustment',
          userId: user.id,
          note: 'Manual batch correction',
        });
      }
      toast.success('Batch updated');
    } else if (productId) {
      // Same number and expiry is the same lot — top it up rather than leave two
      // identical-looking rows on the shelf (easy to hit with generated numbers).
      const twin = db.batches.first(
        (b) => b.productId === productId && b.batchNo === payload.batchNo && b.expiry === expiry,
      );
      const target = twin
        ? db.batches.update(twin.id, { ...payload, qty: twin.qty + qty })
        : db.batches.insert({ ...payload, productId, qty, blocked: false });
      if (target) {
        db.movements.insert({
          productId,
          batchId: target.id,
          delta: qty,
          reason: 'opening',
          userId: user.id,
          note: twin ? `Added to batch ${payload.batchNo}` : 'Batch added manually',
        });
      }
      toast.success(twin ? `Added to batch ${payload.batchNo}` : 'Batch added');
    }
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={batch ? `Edit batch ${batch.batchNo}` : 'Add batch'}
      subtitle="Expiry, quantity and pricing for this lot"
      footer={
        <>
          <Btn title="Cancel" kind="ghost" onPress={onClose} />
          <Btn title="Save batch" icon="save-outline" onPress={save} />
        </>
      }
    >
      <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
        <Input
          label="Batch number"
          value={form.batchNo}
          onChangeText={(t) => setForm((f) => ({ ...f, batchNo: t }))}
          placeholder={isValidYearMonth(normaliseExpiryInput(form.expiry)) ? autoBatchNo(normaliseExpiryInput(form.expiry)) : 'Auto'}
          hint={form.batchNo.trim() ? undefined : 'Generated from the expiry if left blank'}
          autoCapitalize="characters"
          style={{ flex: 1, minWidth: 160 }}
        />
        <Input
          label="Expiry (MM/YY)"
          required
          value={form.expiry}
          onChangeText={(t) => setForm((f) => ({ ...f, expiry: maskExpiryInput(t) }))}
          placeholder="04/27"
          keyboardType="number-pad"
          maxLength={5}
          hint="Stock is usable through the last day of this month"
          style={{ flex: 1, minWidth: 160 }}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
        <Input
          label="Quantity (units)"
          value={form.qty}
          onChangeText={(t) => setForm((f) => ({ ...f, qty: t }))}
          keyboardType="number-pad"
          style={{ flex: 1, minWidth: 120 }}
        />
        <Input
          label="Purchase price / unit"
          value={form.purchasePrice}
          onChangeText={(t) => setForm((f) => ({ ...f, purchasePrice: t }))}
          keyboardType="decimal-pad"
          style={{ flex: 1, minWidth: 140 }}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
        <Input
          label="MRP / unit"
          value={form.mrp}
          onChangeText={(t) => setForm((f) => ({ ...f, mrp: t }))}
          keyboardType="decimal-pad"
          style={{ flex: 1, minWidth: 140 }}
        />
        <Input
          label="Selling price / unit"
          value={form.sellingPrice}
          onChangeText={(t) => setForm((f) => ({ ...f, sellingPrice: t }))}
          keyboardType="decimal-pad"
          hint="Leave 0 to sell at MRP"
          style={{ flex: 1, minWidth: 140 }}
        />
      </View>

      {suppliers.length ? (
        <Select
          label="Supplier"
          value={form.supplierId}
          options={[{ value: '', label: 'Not specified' }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]}
          onChange={(v) => setForm((f) => ({ ...f, supplierId: v }))}
        />
      ) : null}
    </Sheet>
  );
}
