import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../theme/tokens';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { useNav } from '../state/NavContext';
import { applyStockDelta, deadStock, expiryAlerts, lowStockAlerts, stockOnHand } from '../services/stock';
import { money } from '../utils/format';
import { fmtExpiry } from '../utils/dates';
import { Screen } from '../components/molecules/Screen';
import { Card, Grid, Stack } from '../components/atoms/Card';
import { Segmented } from '../components/atoms/Select';
import { Btn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { Badge } from '../components/atoms/Badge';
import { Column, Table } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { StatCard } from '../components/molecules/StatCard';
import { useToast } from '../components/molecules/Toast';
import { ExpiryPill, StockPill } from '../components/organisms/ExpiryPill';
import { downloadFile, toCsv } from '../services/share';

type Tab = 'expiry' | 'low' | 'dead';

/**
 * The "money leaking out of the shop" screen: stock about to expire, items
 * running out, and capital sitting in slow movers.
 */
export function AlertsScreen() {
  const { db, version } = useDb();
  const { user, can } = useAuth();
  const nav = useNav();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('expiry');

  const expiring = useMemo(() => expiryAlerts(db, db.settings.expiryWarnDays), [db, version]);
  const low = useMemo(() => lowStockAlerts(db), [db, version]);
  const dead = useMemo(() => deadStock(db, 90), [db, version]);

  const expired = expiring.filter((e) => e.days < 0);
  const expiredValue = expired.reduce((s, e) => s + e.value, 0);

  const writeOff = (batchId: string, productName: string) => {
    if (!user) return;
    const batch = db.batches.byId(batchId);
    if (!batch || batch.qty <= 0) return;
    applyStockDelta(db, {
      batchId,
      delta: -batch.qty,
      reason: 'expiry-writeoff',
      userId: user.id,
      note: `Expired stock removed from shelf — ${productName}`,
    });
    db.batches.update(batchId, { blocked: true });
    toast.success(`${productName}: ${batch.qty} unit(s) written off`);
  };

  const expiryColumns: Column<(typeof expiring)[number]>[] = [
    {
      key: 'product',
      title: 'Product',
      flex: 2,
      render: (e) => (
        <View style={{ gap: 2 }}>
          <Txt variant="label">{e.product.name}</Txt>
          <Txt variant="caption" tone="muted">
            Batch {e.batch.batchNo} · Exp {fmtExpiry(e.batch.expiry)}
            {e.product.rack ? ` · Rack ${e.product.rack}` : ''}
          </Txt>
        </View>
      ),
    },
    { key: 'status', title: 'Expiry', flex: 1, render: (e) => <ExpiryPill expiry={e.batch.expiry} /> },
    { key: 'qty', title: 'Qty', flex: 1, align: 'right', render: (e) => <Txt variant="label">{e.batch.qty}</Txt> },
    { key: 'value', title: 'Value at cost', flex: 1, align: 'right', hideOnPhone: true, render: (e) => <Txt variant="label" tone="muted">{money(e.value)}</Txt> },
    {
      key: 'action',
      title: '',
      width: 170,
      align: 'right',
      render: (e) => (
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          {e.days < 0 && can('manage-stock') ? (
            <Btn title="Write off" size="sm" kind="danger" onPress={() => writeOff(e.batch.id, e.product.name)} />
          ) : null}
          <Btn title="Open" size="sm" kind="ghost" onPress={() => nav.navigate('product', { id: e.product.id })} />
        </View>
      ),
    },
  ];

  const lowColumns: Column<(typeof low)[number]>[] = [
    {
      key: 'product',
      title: 'Product',
      flex: 2,
      render: (l) => (
        <View style={{ gap: 2 }}>
          <Txt variant="label">{l.product.name}</Txt>
          <Txt variant="caption" tone="muted">
            {l.product.composition ?? l.product.manufacturer ?? '—'}
          </Txt>
        </View>
      ),
    },
    { key: 'stock', title: 'On hand', flex: 1, render: (l) => <StockPill onHand={l.onHand} reorderLevel={l.reorderLevel} /> },
    { key: 'reorder', title: 'Reorder at', flex: 1, align: 'right', hideOnPhone: true, render: (l) => <Txt variant="label" tone="muted">{l.reorderLevel}</Txt> },
    {
      key: 'action',
      title: '',
      width: 160,
      align: 'right',
      render: (l) => (
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          {can('manage-purchase') ? <Btn title="Order" size="sm" kind="secondary" onPress={() => nav.navigate('purchase')} /> : null}
          <Btn title="Open" size="sm" kind="ghost" onPress={() => nav.navigate('product', { id: l.product.id })} />
        </View>
      ),
    },
  ];

  const deadColumns: Column<(typeof dead)[number]>[] = [
    {
      key: 'product',
      title: 'Product',
      flex: 2,
      render: (d) => (
        <View style={{ gap: 2 }}>
          <Txt variant="label">{d.product.name}</Txt>
          <Txt variant="caption" tone="muted">
            No sale in the last 90 days
          </Txt>
        </View>
      ),
    },
    { key: 'qty', title: 'On hand', flex: 1, align: 'right', render: (d) => <Txt variant="label">{d.onHand}</Txt> },
    { key: 'value', title: 'Locked capital', flex: 1, align: 'right', render: (d) => <Txt variant="label" tone="warn">{money(d.value)}</Txt> },
    { key: 'action', title: '', width: 90, align: 'right', render: (d) => <Btn title="Open" size="sm" kind="ghost" onPress={() => nav.navigate('product', { id: d.product.id })} /> },
  ];

  const exportList = () => {
    const rows =
      tab === 'expiry'
        ? expiring.map((e) => ({ product: e.product.name, batch: e.batch.batchNo, expiry: fmtExpiry(e.batch.expiry), daysLeft: e.days, qty: e.batch.qty, valueAtCost: e.value.toFixed(2) }))
        : tab === 'low'
          ? low.map((l) => ({ product: l.product.name, onHand: l.onHand, reorderLevel: l.reorderLevel, manufacturer: l.product.manufacturer ?? '' }))
          : dead.map((d) => ({ product: d.product.name, onHand: d.onHand, lockedCapital: d.value.toFixed(2) }));
    const ok = downloadFile(`${tab}-report.csv`, toCsv(rows), 'text/csv');
    toast[ok ? 'success' : 'info'](ok ? 'CSV downloaded' : 'CSV export is available on the web build');
  };

  return (
    <Screen
      title="Expiry & low stock"
      subtitle="Act on these weekly and you will rarely write off stock"
      actions={<Btn title="Export CSV" icon="download-outline" kind="secondary" size="sm" onPress={exportList} />}
    >
      <Stack gap={spacing.lg}>
        <Grid min={230} gap={spacing.md}>
          <StatCard label="Already expired" value={String(expired.length)} sub={`${money(expiredValue)} at cost`} icon="close-circle-outline" tone={expired.length ? 'danger' : 'ok'} />
          <StatCard label="Expiring soon" value={String(expiring.length - expired.length)} sub={`next ${db.settings.expiryWarnDays} days`} icon="alert-circle-outline" tone="warn" />
          <StatCard label="Low / out of stock" value={String(low.length)} icon="cube-outline" tone={low.length ? 'warn' : 'ok'} />
          <StatCard label="Dead stock" value={money(dead.reduce((s, d) => s + d.value, 0))} sub={`${dead.length} item(s)`} icon="hourglass-outline" tone="neutral" />
        </Grid>

        <Segmented
          value={tab}
          options={[
            { value: 'expiry', label: `Expiry (${expiring.length})` },
            { value: 'low', label: `Low stock (${low.length})` },
            { value: 'dead', label: `Dead stock (${dead.length})` },
          ]}
          onChange={(v) => setTab(v as Tab)}
        />

        <Card padded={false}>
          {tab === 'expiry' ? (
            <Table
              columns={expiryColumns}
              rows={expiring}
              keyExtractor={(e) => e.batch.id}
              minWidth={880}
              empty={<EmptyState icon="checkmark-circle-outline" title="Nothing expiring" message={`No batch expires in the next ${db.settings.expiryWarnDays} days.`} />}
            />
          ) : tab === 'low' ? (
            <Table
              columns={lowColumns}
              rows={low}
              keyExtractor={(l) => l.product.id}
              minWidth={780}
              empty={<EmptyState icon="checkmark-circle-outline" title="Stock levels are healthy" />}
            />
          ) : (
            <Table
              columns={deadColumns}
              rows={dead}
              keyExtractor={(d) => d.product.id}
              minWidth={700}
              empty={<EmptyState icon="checkmark-circle-outline" title="Everything is moving" message="No product has been idle for 90 days." />}
            />
          )}
        </Card>
      </Stack>
    </Screen>
  );
}
