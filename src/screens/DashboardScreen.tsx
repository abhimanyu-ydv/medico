import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { useNav } from '../state/NavContext';
import { addDays, fmtTime, rangeFor, relativeDays, startOfDay } from '../utils/dates';
import { money, num } from '../utils/format';
import { dailySeries, paymentBreakdown, salesSummary, topProducts } from '../services/reports';
import { expiryAlerts, inventoryValuation, lowStockAlerts } from '../services/stock';
import { Screen, Row } from '../components/molecules/Screen';
import { StatCard } from '../components/molecules/StatCard';
import { AreaChart, BarList, Donut } from '../components/molecules/Chart';
import { Card, Divider, Grid, Stack } from '../components/atoms/Card';
import { Txt } from '../components/atoms/Txt';
import { Btn } from '../components/atoms/Btn';
import { Badge } from '../components/atoms/Badge';
import { EmptyState } from '../components/molecules/EmptyState';
import { KeyValue } from '../components/molecules/Table';
import { ExpiryPill } from '../components/organisms/ExpiryPill';
import { initials } from '../utils/format';

const pctChange = (now: number, before: number): number | null => {
  if (!before) return now > 0 ? 100 : null;
  return ((now - before) / before) * 100;
};

export function DashboardScreen() {
  const { colors, isPhone } = useTheme();
  const { db, version } = useDb();
  const { user, can } = useAuth();
  const nav = useNav();

  const data = useMemo(() => {
    const today = rangeFor('today');
    const month = rangeFor('month');

    // yesterday, for the today-vs-yesterday delta
    const yStart = addDays(startOfDay(), -1);
    const yEnd = new Date(yStart);
    yEnd.setHours(23, 59, 59, 999);

    // previous month-to-date, for the month delta
    const pmStart = new Date(month.from);
    pmStart.setMonth(pmStart.getMonth() - 1);
    const pmEnd = new Date(pmStart);
    pmEnd.setDate(new Date().getDate());

    const thirty = { from: addDays(startOfDay(), -29), to: new Date() };

    return {
      today: salesSummary(db, today.from, today.to),
      yesterday: salesSummary(db, yStart, yEnd),
      month: salesSummary(db, month.from, month.to),
      prevMonth: salesSummary(db, pmStart, pmEnd),
      series: dailySeries(db, thirty.from, thirty.to),
      payments: paymentBreakdown(db, today.from, today.to),
      monthPayments: paymentBreakdown(db, month.from, month.to),
      top: topProducts(db, month.from, month.to, 6),
      expiring: expiryAlerts(db, db.settings.expiryWarnDays),
      low: lowStockAlerts(db),
      valuation: inventoryValuation(db),
      recent: [...db.sales.all()]
        .filter((s) => s.status !== 'held')
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 7),
      held: db.sales.find((s) => s.status === 'held'),
    };
  }, [db, version]);

  const expired = data.expiring.filter((e) => e.days < 0);
  const trend = data.series.map((d) => d.revenue);

  const PAYMENT_COLORS: Record<string, string> = {
    cash: colors.brand,
    upi: colors.accent,
    card: colors.info,
    wallet: colors.warn,
    netbanking: '#0694A2',
    cheque: '#9061F9',
    credit: colors.danger,
  };

  const donutSegments = data.monthPayments.map((p) => ({
    label: p.method,
    value: p.amount,
    color: PAYMENT_COLORS[p.method] ?? colors.textFaint,
  }));

  return (
    <Screen
      title={`${greeting()}, ${user?.fullName ?? 'there'}`}
      subtitle={`${db.settings.storeName} · ${new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })}`}
      actions={
        <>
          <Btn title="Returns" icon="swap-horizontal-outline" kind="secondary" onPress={() => nav.go('returns')} />
          <Btn title="New bill" icon="add" onPress={() => nav.go('billing')} />
        </>
      }
    >
      <Stack gap={spacing.lg}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Btn title="New bill" icon="cart-outline" onPress={() => nav.go('billing')} />
          {can('manage-stock') ? (
            <Btn title="Receive stock" icon="download-outline" kind="secondary" onPress={() => nav.go('purchase')} />
          ) : null}
          <Btn title="Alerts" icon="alert-circle-outline" kind="secondary" onPress={() => nav.go('alerts')} />
          {can('view-reports') ? (
            <Btn title="Reports" icon="bar-chart-outline" kind="outline" onPress={() => nav.go('reports')} />
          ) : null}
        </View>
        <Grid min={230} gap={spacing.md}>
          <StatCard
            label="Today's sales"
            value={money(data.today.revenue)}
            sub={`${data.today.billCount} bills · avg ${money(data.today.avgBill)}`}
            icon="trending-up-outline"
            tone="brand"
            delta={pctChange(data.today.revenue, data.yesterday.revenue)}
            trend={trend.slice(-14)}
            onPress={() => nav.go('sales')}
          />
          <StatCard
            label="This month"
            value={money(data.month.revenue)}
            sub={`profit ${money(data.month.grossProfit)} · ${data.month.marginPct.toFixed(1)}% margin`}
            icon="calendar-outline"
            tone="info"
            delta={pctChange(data.month.revenue, data.prevMonth.revenue)}
            onPress={() => nav.go('reports')}
          />
          <StatCard
            label="Stock value"
            value={money(data.valuation.cost)}
            sub={`${num(data.valuation.units)} units on shelf`}
            icon="cube-outline"
            tone="neutral"
            onPress={() => nav.go('inventory')}
          />
          <StatCard
            label="Needs attention"
            value={String(data.expiring.length + data.low.length)}
            sub={`${expired.length} expired · ${data.low.length} low stock`}
            icon="alert-circle-outline"
            tone={expired.length ? 'danger' : data.expiring.length ? 'warn' : 'ok'}
            onPress={() => nav.go('alerts')}
          />
        </Grid>

        {expired.length > 0 || data.held.length > 0 ? (
          <View style={{ flexDirection: isPhone ? 'column' : 'row', gap: spacing.md }}>
            {expired.length > 0 ? (
              <Banner
                tone="danger"
                icon="close-circle"
                text={`${expired.length} batch(es) expired and are blocked from billing. Pull them off the shelf today.`}
                actionLabel="Review"
                onAction={() => nav.go('alerts')}
              />
            ) : null}
            {data.held.length > 0 ? (
              <Banner
                tone="warn"
                icon="pause-circle"
                text={`${data.held.length} bill(s) on hold waiting for a customer to return.`}
                actionLabel="Open"
                onAction={() => nav.go('sales')}
              />
            ) : null}
          </View>
        ) : null}

        <Row stackOnTablet>
          <View style={{ flex: 2, gap: spacing.lg, minWidth: 0 }}>
            <Card
              title="Revenue — last 30 days"
              icon="analytics-outline"
              accent="brand"
              subtitle={`${money(trend.reduce((s, v) => s + v, 0))} collected`}
              right={<Btn title="Reports" size="sm" kind="ghost" iconRight="chevron-forward" onPress={() => nav.go('reports')} />}
            >
              {trend.some((v) => v > 0) ? (
                <AreaChart
                  data={data.series.map((d) => ({
                    label: new Date(d.day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
                    value: d.revenue,
                    meta: `${d.bills} bill(s)`,
                  }))}
                  height={220}
                  format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(Math.round(v)))}
                />
              ) : (
                <EmptyState icon="bar-chart-outline" title="No sales yet" message="Your revenue trend will appear here." compact />
              )}
            </Card>

            <Card
              title="Recent bills"
              icon="receipt-outline"
              right={<Btn title="All bills" size="sm" kind="ghost" iconRight="chevron-forward" onPress={() => nav.go('sales')} />}
              padded={false}
            >
              {data.recent.length === 0 ? (
                <EmptyState icon="receipt-outline" title="No bills yet" message="Your first sale will show up here." compact />
              ) : (
                data.recent.map((sale) => (
                  <Pressable
                    key={sale.id}
                    onPress={() => nav.navigate('sale', { id: sale.id })}
                    style={({ pressed, hovered }: any) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      paddingHorizontal: spacing.lg,
                      paddingVertical: spacing.md,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                      backgroundColor: pressed || hovered ? colors.surfaceSunken : 'transparent',
                    })}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: radius.pill,
                        backgroundColor: colors.surfaceSunken,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Txt variant="caption" tone="muted">
                        {sale.customerName ? initials(sale.customerName) : 'W'}
                      </Txt>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt variant="label">{sale.customerName ?? 'Walk-in customer'}</Txt>
                      <Txt variant="caption" tone="muted">
                        {sale.invoiceNo} · {fmtTime(sale.date)} · {sale.lines.length} item(s)
                      </Txt>
                    </View>
                    {sale.status !== 'completed' ? (
                      <Badge label={sale.status} tone={sale.status === 'cancelled' ? 'neutral' : 'warn'} />
                    ) : null}
                    <View style={{ alignItems: 'flex-end' }}>
                      <Txt variant="label">{money(sale.total)}</Txt>
                      <Txt variant="caption" tone="faint">
                        {sale.payments.map((p) => p.method).join('+') || 'unpaid'}
                      </Txt>
                    </View>
                  </Pressable>
                ))
              )}
            </Card>
          </View>

          <View style={{ flex: 1, gap: spacing.lg, minWidth: 0 }}>
            <Card
              title="Today's collection"
              icon="wallet-outline"
              accent="info"
              subtitle={data.payments.length ? undefined : 'Nothing collected yet'}
            >
              <Stack gap={spacing.md}>
                <View style={{ alignItems: 'center' }}>
                  <Donut
                    segments={donutSegments}
                    centerValue={money(data.month.revenue)}
                    centerLabel="this month"
                    size={148}
                  />
                </View>
                <Divider />
                {data.payments.length === 0 ? (
                  <Txt variant="caption" tone="faint" center>
                    First sale of the day is still to come.
                  </Txt>
                ) : (
                  <Stack gap={spacing.sm}>
                    {data.payments.map((p) => (
                      <View key={p.method} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: PAYMENT_COLORS[p.method] ?? colors.textFaint,
                          }}
                        />
                        <Txt variant="label" style={{ flex: 1 }}>
                          {p.method.toUpperCase()}
                        </Txt>
                        <Txt variant="caption" tone="faint">
                          {p.count}
                        </Txt>
                        <Txt variant="label">{money(p.amount)}</Txt>
                      </View>
                    ))}
                    <Divider />
                    <KeyValue label="Collected today" value={money(data.payments.reduce((s, p) => s + p.amount, 0))} bold tone="brand" />
                    {data.today.dueOutstanding > 0 ? (
                      <KeyValue label="On khata" value={money(data.today.dueOutstanding)} tone="danger" />
                    ) : null}
                  </Stack>
                )}
              </Stack>
            </Card>

            <Card
              title="Expiring soon"
              icon="hourglass-outline"
              accent={expired.length ? 'danger' : 'warn'}
              right={<Btn title="View" size="sm" kind="ghost" onPress={() => nav.go('alerts')} />}
            >
              {data.expiring.length === 0 ? (
                <EmptyState icon="checkmark-circle-outline" title="All clear" message="Nothing expires in the next 90 days." compact />
              ) : (
                <Stack gap={spacing.md}>
                  {data.expiring.slice(0, 5).map((e) => (
                    <View key={e.batch.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <View style={{ flex: 1 }}>
                        <Txt variant="label" numberOfLines={1}>
                          {e.product.name}
                        </Txt>
                        <Txt variant="caption" tone="muted">
                          {e.batch.qty} unit(s) · {money(e.value)} at cost
                        </Txt>
                      </View>
                      <ExpiryPill expiry={e.batch.expiry} compact />
                    </View>
                  ))}
                </Stack>
              )}
            </Card>

            {can('view-reports') && data.top.length ? (
              <Card title="Top sellers this month" icon="flame-outline" accent="warn">
                <BarList
                  items={data.top.map((p) => ({ label: p.name, value: p.revenue, sub: `${p.units}u` }))}
                  format={(v) => money(v)}
                />
              </Card>
            ) : null}
          </View>
        </Row>
      </Stack>
    </Screen>
  );
}

function Banner({
  tone,
  icon,
  text,
  actionLabel,
  onAction,
}: {
  tone: 'danger' | 'warn';
  icon: any;
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const { colors } = useTheme();
  const bg = tone === 'danger' ? colors.dangerSoft : colors.warnSoft;
  const fg = tone === 'danger' ? colors.danger : colors.warn;
  return (
    <View
      style={{
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        backgroundColor: bg,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: fg + '33',
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        minWidth: 260,
        flexWrap: 'wrap',
      }}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: radius.pill,
          backgroundColor: fg + '22',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={18} color={fg} />
      </View>
      <Txt variant="label" style={{ flex: 1, minWidth: 140, color: fg }}>
        {text}
      </Txt>
      <Btn title={actionLabel} size="sm" kind={tone === 'danger' ? 'danger' : 'secondary'} onPress={onAction} />
    </View>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
