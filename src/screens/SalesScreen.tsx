import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../theme/tokens';
import { Sale, SaleStatus } from '../domain/types';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { useNav } from '../state/NavContext';
import { useCart } from '../state/CartContext';
import { resumeHeldSale } from '../services/billing';
import { salesSummary } from '../services/reports';
import { contains } from '../utils/search';
import { money } from '../utils/format';
import { fmtDateTime, rangeFor } from '../utils/dates';
import { Screen } from '../components/molecules/Screen';
import { Card, Grid, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Select } from '../components/atoms/Select';
import { Btn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { Badge, BadgeTone } from '../components/atoms/Badge';
import { Column, Table } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { StatCard } from '../components/molecules/StatCard';
import { useToast } from '../components/molecules/Toast';
import { ShareBillSheet } from '../components/organisms/ShareBillSheet';

const STATUS_TONE: Record<SaleStatus, BadgeTone> = {
  completed: 'ok',
  held: 'warn',
  returned: 'danger',
  'partially-returned': 'warn',
  cancelled: 'neutral',
};

type Preset = 'today' | 'week' | 'month' | 'year' | 'all';

export function SalesScreen() {
  const { db, version } = useDb();
  const nav = useNav();
  const cart = useCart();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [preset, setPreset] = useState<Preset>('today');
  const [status, setStatus] = useState<string>('');
  const [shareSale, setShareSale] = useState<Sale | null>(null);

  const { from, to } = useMemo(() => rangeFor(preset), [preset]);

  const rows = useMemo(
    () =>
      db.sales
        .find((s) => {
          const t = new Date(s.date).getTime();
          return t >= from.getTime() && t <= to.getTime();
        })
        .filter((s) => (status ? s.status === status : true))
        .filter((s) => contains(query, s.invoiceNo, s.customerName, s.customerPhone, s.patientId, s.userName))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db, version, from, to, status, query],
  );

  const summary = useMemo(() => salesSummary(db, from, to), [db, version, from, to]);

  const resume = (sale: Sale) => {
    const items = resumeHeldSale(db, sale.id);
    if (!items.length) {
      toast.error('Those items are no longer in stock');
      return;
    }
    cart.loadItems(items);
    if (sale.customerId) cart.setCustomer(db.customers.byId(sale.customerId) ?? null);
    db.sales.update(sale.id, { status: 'cancelled', notes: 'Resumed into a new bill' });
    toast.success('Held bill loaded into the counter');
    nav.go('billing');
  };

  const columns: Column<Sale>[] = [
    {
      key: 'invoice',
      title: 'Invoice',
      flex: 2,
      render: (s) => (
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
            <Txt variant="label">{s.invoiceNo}</Txt>
            <Badge label={s.status} tone={STATUS_TONE[s.status]} />
          </View>
          <Txt variant="caption" tone="muted">
            {fmtDateTime(s.date)} · {s.userName}
          </Txt>
        </View>
      ),
    },
    {
      key: 'customer',
      title: 'Patient',
      flex: 2,
      hideOnPhone: true,
      render: (s) => (
        <View>
          <Txt variant="label">{s.customerName ?? 'Walk-in'}</Txt>
          <Txt variant="caption" tone="faint">
            {s.customerPhone ?? '—'}
          </Txt>
        </View>
      ),
    },
    { key: 'items', title: 'Items', flex: 1, align: 'center', hideOnPhone: true, render: (s) => <Txt variant="label">{s.lines.length}</Txt> },
    {
      key: 'payment',
      title: 'Paid via',
      flex: 1,
      hideOnPhone: true,
      render: (s) => (
        <Txt variant="caption" tone="muted">
          {s.payments.map((p) => p.method).join(', ') || '—'}
        </Txt>
      ),
    },
    {
      key: 'total',
      title: 'Total',
      flex: 1,
      align: 'right',
      render: (s) => (
        <View style={{ alignItems: 'flex-end' }}>
          <Txt variant="label">{money(s.total)}</Txt>
          {s.dueAmount > 0 ? <Badge label={`due ${money(s.dueAmount)}`} tone="danger" /> : null}
        </View>
      ),
    },
    {
      key: 'actions',
      title: '',
      width: 150,
      align: 'right',
      render: (s) => (
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          {s.status === 'held' ? (
            <Btn title="Resume" size="sm" onPress={() => resume(s)} />
          ) : (
            <Btn title="Send" size="sm" kind="secondary" icon="logo-whatsapp" onPress={() => setShareSale(s)} />
          )}
          <Btn title="Open" size="sm" kind="ghost" onPress={() => nav.navigate('sale', { id: s.id })} />
        </View>
      ),
    },
  ];

  return (
    <Screen title="Bills" subtitle="Every invoice raised at this store" actions={<Btn title="New bill" icon="add" size="sm" onPress={() => nav.go('billing')} />}>
      <Stack gap={spacing.lg}>
        <Grid min={230} gap={spacing.md}>
          <StatCard label="Revenue" value={money(summary.revenue)} sub={`${summary.billCount} bill(s)`} icon="cash-outline" tone="brand" />
          <StatCard label="Average bill" value={money(summary.avgBill)} icon="stats-chart-outline" tone="info" />
          <StatCard label="Discount given" value={money(summary.discountGiven)} icon="pricetag-outline" tone="warn" />
          <StatCard label="Refunds" value={money(summary.refunds)} icon="return-down-back-outline" tone={summary.refunds > 0 ? 'danger' : 'ok'} />
        </Grid>

        <Card padded>
          <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <Input value={query} onChangeText={setQuery} placeholder="Invoice, patient name or mobile" icon="search" style={{ flex: 2, minWidth: 220 }} />
            <Select
              label="Period"
              value={preset}
              options={[
                { value: 'today', label: 'Today' },
                { value: 'week', label: 'Last 7 days' },
                { value: 'month', label: 'This month' },
                { value: 'year', label: 'This year' },
                { value: 'all', label: 'All time' },
              ]}
              onChange={(v) => setPreset(v as Preset)}
              style={{ flex: 1, minWidth: 150 }}
            />
            <Select
              label="Status"
              value={status}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'completed', label: 'Completed' },
                { value: 'held', label: 'Held' },
                { value: 'partially-returned', label: 'Partially returned' },
                { value: 'returned', label: 'Returned' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
              onChange={setStatus}
              style={{ flex: 1, minWidth: 160 }}
            />
          </View>
        </Card>

        <Card padded={false}>
          <Table
            columns={columns}
            rows={rows}
            keyExtractor={(s) => s.id}
            onRowPress={(s) => nav.navigate('sale', { id: s.id })}
            minWidth={980}
            empty={<EmptyState icon="receipt-outline" title="No bills in this period" message="Change the period filter or raise a new bill." actionLabel="New bill" onAction={() => nav.go('billing')} />}
          />
        </Card>
      </Stack>

      <ShareBillSheet visible={!!shareSale} sale={shareSale} onClose={() => setShareSale(null)} />
    </Screen>
  );
}
