import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { useDb } from '../state/DbContext';
import { useNav } from '../state/NavContext';
import { creditOutstanding, dailySeries, dayClose, gstSummary, paymentBreakdown, salesInRange, salesSummary, staffPerformance, topProducts, weakMarginProducts } from '../services/reports';
import { inventoryValuation } from '../services/stock';
import { money, num, pct, round2, toNumber } from '../utils/format';
import { previousRange, rangeFor } from '../utils/dates';
import { downloadFile, toCsv } from '../services/share';
import { Screen, Row } from '../components/molecules/Screen';
import { Card, Divider, Grid, Stack } from '../components/atoms/Card';
import { Segmented } from '../components/atoms/Select';
import { Input } from '../components/atoms/Input';
import { Btn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { StatCard } from '../components/molecules/StatCard';
import { AreaChart, BarList, Donut } from '../components/molecules/Chart';
import { Column, KeyValue, Table } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { useToast } from '../components/molecules/Toast';

type Preset = 'today' | 'week' | 'month' | 'year';

export function ReportsScreen() {
  const { colors } = useTheme();
  const { db, version } = useDb();
  const nav = useNav();
  const toast = useToast();
  const [preset, setPreset] = useState<Preset>('month');

  const { from, to } = useMemo(() => rangeFor(preset), [preset]);
  const prev = useMemo(() => previousRange(from, to), [from, to]);

  const data = useMemo(
    () => ({
      summary: salesSummary(db, from, to),
      previous: salesSummary(db, prev.from, prev.to),
      payments: paymentBreakdown(db, from, to),
      top: topProducts(db, from, to, 12),
      weak: weakMarginProducts(db, from, to),
      gst: gstSummary(db, from, to),
      staff: staffPerformance(db, from, to),
      series: dailySeries(db, from, to),
      dues: creditOutstanding(db),
      valuation: inventoryValuation(db),
      sales: salesInRange(db, from, to),
    }),
    [db, version, from, to, prev],
  );

  const maxRevenue = Math.max(1, ...data.series.map((d) => d.revenue));
  const pctChange = (now: number, before: number): number | null => {
    if (!before) return now > 0 ? 100 : null;
    return ((now - before) / before) * 100;
  };

  const PAYMENT_COLORS: Record<string, string> = {
    cash: colors.brand,
    upi: colors.accent,
    card: colors.info,
    wallet: colors.warn,
    netbanking: '#0694A2',
    cheque: '#9061F9',
    credit: colors.danger,
  };

  const productColumns: Column<(typeof data.top)[number]>[] = [
    { key: 'name', title: 'Product', flex: 2, render: (p) => <Txt variant="label" numberOfLines={1}>{p.name}</Txt> },
    { key: 'units', title: 'Units', flex: 1, align: 'right', render: (p) => <Txt variant="label">{num(p.units)}</Txt> },
    { key: 'revenue', title: 'Revenue', flex: 1, align: 'right', render: (p) => <Txt variant="label">{money(p.revenue)}</Txt> },
    { key: 'profit', title: 'Profit', flex: 1, align: 'right', hideOnPhone: true, render: (p) => <Txt variant="label" tone={p.profit >= 0 ? 'ok' : 'danger'}>{money(p.profit)}</Txt> },
  ];

  const exportSales = () => {
    const ok = downloadFile(
      `sales-${preset}.csv`,
      toCsv(
        data.sales.map((s) => ({
          invoice: s.invoiceNo,
          date: s.date,
          customer: s.customerName ?? 'Walk-in',
          items: s.lines.length,
          total: s.total.toFixed(2),
          tax: s.taxTotal.toFixed(2),
          discount: (s.lineDiscountTotal + s.billDiscountAmount).toFixed(2),
          due: s.dueAmount.toFixed(2),
          payments: s.payments.map((p) => p.method).join('+'),
          staff: s.userName,
        })),
      ),
      'text/csv',
    );
    toast[ok ? 'success' : 'info'](ok ? 'Sales CSV downloaded' : 'CSV export is available on the web build');
  };

  const exportGst = () => {
    const ok = downloadFile(
      `gst-summary-${preset}.csv`,
      toCsv(data.gst.map((g) => ({ rate: `${g.rate}%`, taxable: g.taxable.toFixed(2), cgst: g.cgst.toFixed(2), sgst: g.sgst.toFixed(2), totalTax: g.total.toFixed(2) }))),
      'text/csv',
    );
    toast[ok ? 'success' : 'info'](ok ? 'GST summary downloaded' : 'CSV export is available on the web build');
  };

  return (
    <Screen
      title="Reports"
      subtitle="Sales, profit, GST and collections"
      actions={
        <>
          <Segmented
            value={preset}
            options={[
              { value: 'today', label: 'Today' },
              { value: 'week', label: '7 days' },
              { value: 'month', label: 'Month' },
              { value: 'year', label: 'Year' },
            ]}
            onChange={(v) => setPreset(v as Preset)}
            style={{ minWidth: 300 }}
          />
          <Btn title="Export GST" icon="download-outline" kind="secondary" size="sm" onPress={exportGst} />
          <Btn title="Export sales" icon="receipt-outline" kind="secondary" size="sm" onPress={exportSales} />
        </>
      }
    >
      <Stack gap={spacing.lg}>
        <Grid min={230} gap={spacing.md}>
          <StatCard
            label="Net revenue"
            value={money(data.summary.netRevenue)}
            sub={`${data.summary.billCount} bill(s) · vs previous period`}
            icon="cash-outline"
            tone="brand"
            delta={pctChange(data.summary.netRevenue, data.previous.netRevenue)}
          />
          <StatCard
            label="Gross profit"
            value={money(data.summary.grossProfit)}
            sub={`margin ${pct(data.summary.marginPct)}`}
            icon="trending-up-outline"
            tone={data.summary.grossProfit >= 0 ? 'ok' : 'danger'}
            delta={pctChange(data.summary.grossProfit, data.previous.grossProfit)}
          />
          <StatCard
            label="GST collected"
            value={money(data.summary.taxCollected)}
            icon="document-text-outline"
            tone="info"
            delta={pctChange(data.summary.taxCollected, data.previous.taxCollected)}
          />
          <StatCard
            label="Discounts given"
            value={money(data.summary.discountGiven)}
            icon="pricetag-outline"
            tone="warn"
            delta={pctChange(data.summary.discountGiven, data.previous.discountGiven)}
            invertDelta
          />
        </Grid>

        <Card
          title="Revenue trend"
          subtitle={`${data.series.length} day(s) · peak ${money(maxRevenue)}`}
        >
          {data.series.length === 0 || !data.series.some((d) => d.revenue > 0) ? (
            <EmptyState icon="bar-chart-outline" title="No data in this period" compact />
          ) : (
            <AreaChart
              data={data.series.map((d) => ({
                label: new Date(d.day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
                value: d.revenue,
                meta: `${d.bills} bill(s)`,
              }))}
              height={230}
              format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(Math.round(v)))}
            />
          )}
        </Card>

        <Row>
          <View style={{ flex: 2, gap: spacing.lg }}>
            <Card title="Best sellers" padded={false}>
              <Table
                columns={productColumns}
                rows={data.top}
                keyExtractor={(p) => p.productId}
                onRowPress={(p) => nav.navigate('product', { id: p.productId })}
                minWidth={620}
                empty={<EmptyState icon="cube-outline" title="No sales in this period" compact />}
              />
            </Card>

            {data.weak.length ? (
              <Card
                title="Thin margins"
                subtitle="Sold this period under 15% margin — check rate or cost"
                accent="warn"
                icon="alert-circle-outline"
              >
                <Stack gap={spacing.sm}>
                  {data.weak.map((p) => (
                    <View key={p.productId} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Txt variant="label" numberOfLines={1}>
                          {p.name}
                        </Txt>
                        <Txt variant="caption" tone="faint">
                          {num(p.units)} units · {money(p.revenue)} revenue
                        </Txt>
                      </View>
                      <Txt variant="label" tone={p.marginPct < 0 ? 'danger' : 'warn'}>
                        {p.marginPct.toFixed(1)}%
                      </Txt>
                      <Btn title="Open" size="sm" kind="ghost" onPress={() => nav.navigate('product', { id: p.productId })} />
                    </View>
                  ))}
                </Stack>
              </Card>
            ) : null}

            <Card title="GST summary" subtitle="Rate-wise taxable value and tax">
              {data.gst.length === 0 ? (
                <EmptyState icon="document-text-outline" title="Nothing to report" compact />
              ) : (
                <Stack gap={spacing.sm}>
                  {data.gst.map((g) => (
                    <View key={g.rate} style={{ gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Txt variant="label">GST {g.rate}%</Txt>
                        <Txt variant="label">{money(g.total)}</Txt>
                      </View>
                      <Txt variant="caption" tone="muted">
                        Taxable {money(g.taxable)} · CGST {money(g.cgst)} · SGST {money(g.sgst)}
                      </Txt>
                      <Divider />
                    </View>
                  ))}
                  <KeyValue label="Total tax" value={money(data.gst.reduce((s, g) => s + g.total, 0))} bold tone="brand" />
                </Stack>
              )}
            </Card>
          </View>

          <View style={{ flex: 1, gap: spacing.lg }}>
            <DayCloseCard />

            <Card title="Collection by method">
              {data.payments.length === 0 ? (
                <EmptyState icon="wallet-outline" title="Nothing collected" compact />
              ) : (
                <Stack gap={spacing.lg}>
                  <View style={{ alignItems: 'center' }}>
                    <Donut
                      segments={data.payments.map((p) => ({
                        label: p.method,
                        value: p.amount,
                        color: PAYMENT_COLORS[p.method] ?? colors.textFaint,
                      }))}
                      centerValue={money(data.payments.reduce((s, p) => s + p.amount, 0))}
                      centerLabel="collected"
                      size={160}
                    />
                  </View>
                  <Stack gap={spacing.sm}>
                    {data.payments.map((p) => (
                      <View key={p.method} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PAYMENT_COLORS[p.method] ?? colors.textFaint }} />
                        <Txt variant="label" style={{ flex: 1 }}>{p.method.toUpperCase()}</Txt>
                        <Txt variant="caption" tone="faint">{p.count}</Txt>
                        <Txt variant="label">{money(p.amount)}</Txt>
                      </View>
                    ))}
                  </Stack>
                </Stack>
              )}
            </Card>

            <Card title="Profitability">
              <Stack gap={spacing.sm}>
                <KeyValue label="Revenue" value={money(data.summary.revenue)} />
                <KeyValue label="Refunds" value={`-${money(data.summary.refunds)}`} tone="danger" />
                <KeyValue label="Cost of goods" value={money(data.summary.costOfGoods)} />
                <Divider />
                <KeyValue label="Gross profit" value={money(data.summary.grossProfit)} bold tone={data.summary.grossProfit >= 0 ? 'ok' : 'danger'} />
                <KeyValue label="Margin" value={pct(data.summary.marginPct)} />
                <Divider />
                <KeyValue label="Stock at cost" value={money(data.valuation.cost)} />
                <KeyValue label="Stock at MRP" value={money(data.valuation.retail)} />
              </Stack>
            </Card>

            {data.staff.length > 1 ? (
              <Card title="By staff member">
                <Stack gap={spacing.sm}>
                  {data.staff.map((s) => (
                    <KeyValue key={s.name} label={`${s.name} (${s.bills})`} value={money(s.revenue)} />
                  ))}
                </Stack>
              </Card>
            ) : null}

            {data.dues.length ? (
              <Card title="Khata (credit) outstanding" subtitle="Follow-up list">
                <Stack gap={spacing.sm}>
                  {data.dues.slice(0, 10).map((d) => (
                    <View key={d.customer.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <View style={{ flex: 1 }}>
                        <Txt variant="label" numberOfLines={1}>
                          {d.customer.name}
                        </Txt>
                        <Txt variant="caption" tone="faint">
                          {d.customer.phone}
                        </Txt>
                      </View>
                      <Txt variant="label" tone="danger">
                        {money(d.amount)}
                      </Txt>
                      <Btn title="Open" size="sm" kind="ghost" onPress={() => nav.navigate('patient', { id: d.customer.id })} />
                    </View>
                  ))}
                </Stack>
              </Card>
            ) : null}
          </View>
        </Row>
      </Stack>
    </Screen>
  );
}

/**
 * Shutter-down count.
 *
 * Only cash moves the drawer, so UPI, card and khata are listed separately —
 * when the count doesn't agree, the gap points at the till, not at the machine.
 * The float and the counted notes are typed in here rather than stored: this is
 * a check you do once at closing time, not a ledger.
 */
function DayCloseCard() {
  const { db, version } = useDb();
  const [float, setFloat] = useState('');
  const [counted, setCounted] = useState('');

  const today = useMemo(() => rangeFor('today'), []);
  const close = useMemo(
    () => dayClose(db, today.from, today.to, toNumber(float, 0)),
    [db, version, today, float],
  );

  const difference = counted.trim() === '' ? null : round2(toNumber(counted, 0) - close.expectedCash);

  return (
    <Card title="Cash drawer — day close" subtitle="Count the till before you shut the shutter">
      <Stack gap={spacing.sm}>
        <KeyValue label={`Billed today (${close.billCount})`} value={money(close.billed)} />
        <Divider />
        <Input label="Opening float" value={float} onChangeText={setFloat} keyboardType="decimal-pad" placeholder="0" />
        <KeyValue label="Cash taken" value={money(close.cashIn)} />
        {close.cashOut > 0 ? <KeyValue label="Cash refunded" value={`-${money(close.cashOut)}`} tone="danger" /> : null}
        <Divider />
        <KeyValue label="Cash should be in drawer" value={money(close.expectedCash)} bold tone="brand" />
        <Input label="Cash counted" value={counted} onChangeText={setCounted} keyboardType="decimal-pad" placeholder="Count the notes" />
        {difference !== null ? (
          <KeyValue
            label={difference === 0 ? 'Tallies' : difference > 0 ? 'Excess in drawer' : 'Short in drawer'}
            value={money(Math.abs(difference))}
            bold
            tone={difference === 0 ? 'ok' : 'danger'}
          />
        ) : null}

        {close.collected.some((c) => c.method !== 'cash') || close.creditGiven > 0 ? (
          <>
            <Divider />
            <Txt variant="caption" tone="faint">
              NOT IN THE DRAWER
            </Txt>
            {close.collected
              .filter((c) => c.method !== 'cash' && c.method !== 'credit')
              .map((c) => (
                <KeyValue key={c.method} label={c.method.toUpperCase()} value={money(c.amount)} />
              ))}
            {close.creditGiven > 0 ? <KeyValue label="On khata (credit)" value={money(close.creditGiven)} tone="danger" /> : null}
          </>
        ) : null}
      </Stack>
    </Card>
  );
}
