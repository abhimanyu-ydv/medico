import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../theme/tokens';
import { Product } from '../domain/types';
import { CATEGORY_OPTIONS } from '../domain/defaults';
import { useDb } from '../state/DbContext';
import { useNav } from '../state/NavContext';
import { useAuth } from '../state/AuthContext';
import { allBatches, inventoryValuation, stockOnHand } from '../services/stock';
import { contains, typeScore } from '../utils/search';
import { money, num, productSubtitle } from '../utils/format';
import { fmtExpiry, daysUntilExpiry } from '../utils/dates';
import { Screen } from '../components/molecules/Screen';
import { Card, Grid, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Select } from '../components/atoms/Select';
import { Btn } from '../components/atoms/Btn';
import { Chip } from '../components/atoms/Chip';
import { Txt } from '../components/atoms/Txt';
import { Badge } from '../components/atoms/Badge';
import { Column, Table } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { StatCard } from '../components/molecules/StatCard';
import { ExpiryPill, StockPill } from '../components/organisms/ExpiryPill';
import { downloadFile, toCsv } from '../services/share';
import { useToast } from '../components/molecules/Toast';

type StockFilter = 'all' | 'low' | 'out' | 'expiring';
type StockSort = 'name' | 'stock' | 'value' | 'expiry';

interface RowData {
  product: Product;
  onHand: number;
  batches: number;
  nearestExpiry?: string;
  value: number;
  mrp: number;
}

export function InventoryScreen() {
  const { db, version } = useDb();
  const nav = useNav();
  const { can } = useAuth();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [sort, setSort] = useState<StockSort>('name');

  const catalogue = useMemo<RowData[]>(() => {
    return db.products.find((p) => p.active).map((product) => {
      const batches = allBatches(db, product.id);
      const onHand = stockOnHand(db, product.id);
      const sellable = batches.filter((b) => b.qty > 0);
      return {
        product,
        onHand,
        batches: sellable.length,
        nearestExpiry: sellable[0]?.expiry,
        value: batches.reduce((s, b) => s + b.qty * b.purchasePrice, 0),
        mrp: sellable[0]?.mrp ?? 0,
      };
    });
  }, [db, version]);

  const counts = useMemo(
    () => ({
      all: catalogue.length,
      low: catalogue.filter((r) => r.onHand > 0 && r.onHand <= r.product.reorderLevel).length,
      out: catalogue.filter((r) => r.onHand <= 0).length,
      expiring: catalogue.filter((r) => r.nearestExpiry && daysUntilExpiry(r.nearestExpiry) <= 90).length,
    }),
    [catalogue],
  );

  const rows = useMemo<RowData[]>(() => {
    return catalogue
      .filter((r) => (category ? r.product.category === category : true))
      .filter(
        (r) =>
          contains(query, r.product.name, r.product.composition, r.product.manufacturer, r.product.barcode) ||
          typeScore(query, r.product) >= 0.7,
      )
      .filter((r) => {
        if (filter === 'low') return r.onHand > 0 && r.onHand <= r.product.reorderLevel;
        if (filter === 'out') return r.onHand <= 0;
        if (filter === 'expiring') return !!r.nearestExpiry && daysUntilExpiry(r.nearestExpiry) <= 90;
        return true;
      })
      .sort((a, b) => {
        if (sort === 'stock') return a.onHand - b.onHand;
        if (sort === 'value') return b.value - a.value;
        if (sort === 'expiry') {
          const da = a.nearestExpiry ? daysUntilExpiry(a.nearestExpiry) : Number.POSITIVE_INFINITY;
          const dbDays = b.nearestExpiry ? daysUntilExpiry(b.nearestExpiry) : Number.POSITIVE_INFINITY;
          return da - dbDays;
        }
        return a.product.name.localeCompare(b.product.name);
      });
  }, [catalogue, query, category, filter, sort]);

  const valuation = useMemo(() => inventoryValuation(db), [db, version]);

  const columns: Column<RowData>[] = [
    {
      key: 'name',
      title: 'Product',
      flex: 3,
      render: (r) => (
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
            <Txt variant="label">{r.product.name}</Txt>
            {r.product.prescriptionRequired ? <Badge label={r.product.schedule} tone="warn" /> : null}
          </View>
          <Txt variant="caption" tone="muted" numberOfLines={1}>
            {r.product.composition ?? productSubtitle(r.product)}
          </Txt>
          <Txt variant="caption" tone="faint" numberOfLines={1}>
            {productSubtitle({ strength: r.product.strength, packSize: r.product.packSize, form: r.product.form })}
            {r.product.rack ? ` · Rack ${r.product.rack}` : ''}
          </Txt>
        </View>
      ),
    },
    { key: 'stock', title: 'Stock', flex: 1, render: (r) => <StockPill onHand={r.onHand} reorderLevel={r.product.reorderLevel} /> },
    {
      key: 'batches',
      title: 'Batches',
      flex: 1,
      hideOnPhone: true,
      render: (r) => (
        <View style={{ gap: 2 }}>
          <Txt variant="caption" tone="muted">
            {r.batches} batch(es)
          </Txt>
          {r.nearestExpiry ? <ExpiryPill expiry={r.nearestExpiry} compact /> : <Txt variant="caption" tone="faint">—</Txt>}
        </View>
      ),
    },
    { key: 'mrp', title: 'MRP', flex: 1, align: 'right', hideOnPhone: true, render: (r) => <Txt variant="label">{r.mrp ? money(r.mrp) : '—'}</Txt> },
    {
      key: 'value',
      title: 'Stock value',
      flex: 1,
      align: 'right',
      hideOnPhone: true,
      render: (r) => (
        <Txt variant="label" tone="muted">
          {money(r.value)}
        </Txt>
      ),
    },
    {
      key: 'action',
      title: '',
      width: 92,
      align: 'right',
      render: (r) => <Btn title="Open" size="sm" kind="secondary" onPress={() => nav.navigate('product', { id: r.product.id })} />,
    },
  ];

  const exportCsv = () => {
    const ok = downloadFile(
      `inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        rows.map((r) => ({
          name: r.product.name,
          composition: r.product.composition ?? '',
          manufacturer: r.product.manufacturer ?? '',
          form: r.product.form,
          strength: r.product.strength ?? '',
          pack: r.product.packSize ?? '',
          category: r.product.category,
          gst: r.product.gstRate,
          schedule: r.product.schedule,
          onHand: r.onHand,
          batches: r.batches,
          nearestExpiry: r.nearestExpiry ? fmtExpiry(r.nearestExpiry) : '',
          mrp: r.mrp,
          stockValueAtCost: r.value.toFixed(2),
        })),
      ),
      'text/csv',
    );
    toast[ok ? 'success' : 'info'](ok ? 'CSV downloaded' : 'CSV export is available on the web build');
  };

  return (
    <Screen
      title="Inventory"
      subtitle={`${rows.length} product(s) shown · ${num(valuation.units)} units on shelf`}
      actions={
        <>
          <Btn title="Export CSV" icon="download-outline" kind="secondary" size="sm" onPress={exportCsv} />
          {can('manage-stock') ? <Btn title="Receive stock" icon="add" size="sm" onPress={() => nav.navigate('purchase')} /> : null}
          {can('manage-stock') ? <Btn title="New product" icon="cube-outline" kind="outline" size="sm" onPress={() => nav.navigate('product', {})} /> : null}
        </>
      }
    >
      <Stack gap={spacing.lg}>
        <Grid min={230} gap={spacing.md}>
          <StatCard label="Stock at cost" value={money(valuation.cost)} icon="pricetag-outline" tone="neutral" />
          <StatCard label="Stock at MRP" value={money(valuation.retail)} icon="cash-outline" tone="brand" />
          <StatCard label="Potential margin" value={money(valuation.retail - valuation.cost)} icon="trending-up-outline" tone="ok" />
        </Grid>

        <Card padded>
          <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="Search by name, salt, manufacturer or barcode"
              icon="search"
              style={{ flex: 2, minWidth: 220 }}
            />
            <Select
              label="Category"
              value={category}
              options={[{ value: '', label: 'All categories' }, ...CATEGORY_OPTIONS]}
              onChange={setCategory}
              style={{ flex: 1, minWidth: 180 }}
            />
            <Select
              label="Sort"
              value={sort}
              options={[
                { value: 'name', label: 'Name' },
                { value: 'stock', label: 'Lowest stock' },
                { value: 'value', label: 'Highest value' },
                { value: 'expiry', label: 'Nearest expiry' },
              ]}
              onChange={(v) => setSort(v as StockSort)}
              style={{ flex: 1, minWidth: 160 }}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginTop: spacing.md }}>
            <Chip label="All" count={counts.all} active={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip label="Low stock" count={counts.low} active={filter === 'low'} tone="warn" onPress={() => setFilter('low')} />
            <Chip label="Out of stock" count={counts.out} active={filter === 'out'} tone="danger" onPress={() => setFilter('out')} />
            <Chip label="Expiring 90d" count={counts.expiring} active={filter === 'expiring'} tone="warn" onPress={() => setFilter('expiring')} />
          </View>
        </Card>

        <Card padded={false}>
          <Table
            columns={columns}
            rows={rows}
            keyExtractor={(r) => r.product.id}
            onRowPress={(r) => nav.navigate('product', { id: r.product.id })}
            minWidth={900}
            empty={
              <EmptyState
                icon="cube-outline"
                title="Nothing matches those filters"
                message="Try clearing the search or adding the product to your catalogue."
                actionLabel="Add product"
                onAction={() => nav.navigate('product', {})}
              />
            }
          />
        </Card>
      </Stack>
    </Screen>
  );
}
