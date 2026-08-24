import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { Sale } from '../domain/types';
import { useDb } from '../state/DbContext';
import { useNav, useParams } from '../state/NavContext';
import { customerHistory, refillDue } from '../services/patients';
import { callNumber, sendWhatsApp } from '../services/share';
import { money } from '../utils/format';
import { fmtDate, fmtDateTime, relativeDays } from '../utils/dates';
import { Screen, Row } from '../components/molecules/Screen';
import { Card, Divider, Grid, Stack } from '../components/atoms/Card';
import { Txt } from '../components/atoms/Txt';
import { Btn } from '../components/atoms/Btn';
import { Badge } from '../components/atoms/Badge';
import { KeyValue } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { StatCard } from '../components/molecules/StatCard';
import { Sheet } from '../components/molecules/Sheet';
import { useToast } from '../components/molecules/Toast';
import { PatientForm } from '../components/organisms/PatientForm';
import { ShareBillSheet } from '../components/organisms/ShareBillSheet';

/** Everything known about one patient — the "retrieve history by phone" view. */
export function PatientDetailScreen() {
  const { colors } = useTheme();
  const { db, version } = useDb();
  const nav = useNav();
  const toast = useToast();
  const { id } = useParams<{ id: string }>();
  const [editOpen, setEditOpen] = useState(false);
  const [shareSale, setShareSale] = useState<Sale | null>(null);

  const customer = id ? db.customers.byId(id) : undefined;
  const history = useMemo(() => (customer ? customerHistory(db, customer.id) : null), [db, version, customer?.id]);
  const refills = useMemo(() => (customer ? refillDue(db, customer.id) : []), [db, version, customer?.id]);

  if (!customer || !history) {
    return (
      <Screen title="Patient">
        <EmptyState icon="person-outline" title="Patient not found" actionLabel="Back to patients" onAction={() => nav.go('patients')} />
      </Screen>
    );
  }

  return (
    <Screen
      title={customer.name}
      subtitle={`${customer.patientId} · ${customer.phone}${customer.age ? ` · ${customer.age}y` : ''}${customer.gender ? ` · ${customer.gender}` : ''}`}
      actions={
        <>
          <Btn title="Call" icon="call-outline" kind="secondary" size="sm" onPress={() => callNumber(customer.phone)} />
          <Btn
            title="WhatsApp"
            icon="logo-whatsapp"
            kind="success"
            size="sm"
            onPress={async () => {
              const r = await sendWhatsApp(customer.phone, `Hello ${customer.name}, this is ${db.settings.storeName}.`);
              if (!r.ok) toast.error(r.message ?? 'Could not open WhatsApp');
            }}
          />
          <Btn title="Edit" icon="create-outline" kind="outline" size="sm" onPress={() => setEditOpen(true)} />
        </>
      }
    >
      <Stack gap={spacing.lg}>
        {customer.allergies ? (
          <Card flat style={{ backgroundColor: colors.dangerSoft, borderColor: 'transparent' }}>
            <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
              <Ionicons name="warning" size={18} color={colors.danger} />
              <Txt variant="label" tone="danger" style={{ flex: 1 }}>
                Allergic to {customer.allergies}. Check every prescription before dispensing.
              </Txt>
            </View>
          </Card>
        ) : null}

        <Grid min={230} gap={spacing.md}>
          <StatCard label="Lifetime spend" value={money(history.totalSpend)} icon="wallet-outline" tone="brand" />
          <StatCard label="Bills" value={String(history.billCount)} sub={`avg ${money(history.avgBill)}`} icon="receipt-outline" tone="info" />
          <StatCard label="Loyalty points" value={String(customer.loyaltyPoints)} icon="star-outline" tone="ok" />
          <StatCard
            label="Khata balance"
            value={money(history.outstanding)}
            icon="time-outline"
            tone={history.outstanding > 0 ? 'warn' : 'ok'}
          />
        </Grid>

        <Row>
          <View style={{ flex: 2, gap: spacing.lg }}>
            <Card title="Purchase history" subtitle={`${history.sales.length} bill(s)`} padded={false}>
              {history.sales.length === 0 ? (
                <EmptyState icon="receipt-outline" title="No purchases yet" compact />
              ) : (
                history.sales.map((sale) => (
                  <Pressable
                    key={sale.id}
                    onPress={() => nav.navigate('sale', { id: sale.id })}
                    style={({ pressed }) => ({
                      padding: spacing.md,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                      backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
                      gap: 4,
                    })}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <Txt variant="label" style={{ flex: 1 }}>
                        {sale.invoiceNo}
                      </Txt>
                      {sale.status !== 'completed' ? <Badge label={sale.status} tone="warn" /> : null}
                      <Txt variant="label">{money(sale.total)}</Txt>
                    </View>
                    <Txt variant="caption" tone="muted" numberOfLines={2}>
                      {fmtDateTime(sale.date)} · {sale.lines.map((l) => `${l.name} ×${l.qty}`).join(', ')}
                    </Txt>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                      <Btn title="Resend bill" size="sm" kind="ghost" icon="logo-whatsapp" onPress={() => setShareSale(sale)} />
                    </View>
                  </Pressable>
                ))
              )}
            </Card>
          </View>

          <View style={{ flex: 1, gap: spacing.lg }}>
            <Card title="Profile">
              <Stack gap={spacing.sm}>
                <KeyValue label="Patient ID" value={customer.patientId} />
                <KeyValue label="Mobile" value={customer.phone} />
                {customer.email ? <KeyValue label="Email" value={customer.email} /> : null}
                {customer.bloodGroup ? <KeyValue label="Blood group" value={customer.bloodGroup} /> : null}
                {customer.chronicConditions ? <KeyValue label="Conditions" value={customer.chronicConditions} /> : null}
                {customer.doctorName ? <KeyValue label="Doctor" value={customer.doctorName} /> : null}
                {customer.address ? <KeyValue label="Address" value={customer.address} /> : null}
                <Divider />
                <KeyValue label="Registered" value={fmtDate(customer.createdAt)} />
                <KeyValue label="Last visit" value={customer.lastVisitAt ? relativeDays(customer.lastVisitAt) : 'Never'} />
              </Stack>
            </Card>

            {refills.length ? (
              <Card title="Possibly due for a refill" subtitle="Based on their repeat pattern">
                <Stack gap={spacing.sm}>
                  {refills.slice(0, 5).map((r) => (
                    <View key={r.productId} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <View style={{ flex: 1 }}>
                        <Txt variant="label" numberOfLines={1}>
                          {r.name}
                        </Txt>
                        <Txt variant="caption" tone="muted">
                          last bought {relativeDays(r.lastBoughtAt)} · {r.timesBought}× so far
                        </Txt>
                      </View>
                      <Badge label="Follow up" tone="warn" />
                    </View>
                  ))}
                </Stack>
              </Card>
            ) : null}

            <Card title="Most bought">
              {history.items.length === 0 ? (
                <EmptyState icon="cube-outline" title="Nothing yet" compact />
              ) : (
                <Stack gap={spacing.sm}>
                  {history.items.slice(0, 8).map((item) => (
                    <View key={item.productId} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
                        {item.name}
                      </Txt>
                      <Txt variant="caption" tone="muted">
                        {item.totalQty}u · {item.timesBought}×
                      </Txt>
                    </View>
                  ))}
                </Stack>
              )}
            </Card>

            {history.returns.length ? (
              <Card title="Returns">
                <Stack gap={spacing.sm}>
                  {history.returns.map((r) => (
                    <View key={r.id}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Txt variant="label">{r.returnNo}</Txt>
                        <Txt variant="label" tone="danger">
                          -{money(r.refundTotal)}
                        </Txt>
                      </View>
                      <Txt variant="caption" tone="muted">
                        {fmtDate(r.date)} · {r.reason}
                      </Txt>
                    </View>
                  ))}
                </Stack>
              </Card>
            ) : null}
          </View>
        </Row>
      </Stack>

      <Sheet visible={editOpen} onClose={() => setEditOpen(false)} title="Edit patient" width={640}>
        <PatientForm initial={customer} onSaved={() => setEditOpen(false)} onCancel={() => setEditOpen(false)} />
      </Sheet>
      <ShareBillSheet visible={!!shareSale} sale={shareSale} onClose={() => setShareSale(null)} />
    </Screen>
  );
}
