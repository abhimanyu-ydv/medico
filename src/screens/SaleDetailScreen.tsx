import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { spacing } from '../theme/tokens';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { useNav, useParams } from '../state/NavContext';
import { cancelSale } from '../services/billing';
import { returnsForSale } from '../services/returns';
import { money } from '../utils/format';
import { fmtDateTime, fmtExpiry } from '../utils/dates';
import { Screen, Row } from '../components/molecules/Screen';
import { Card, Divider, Stack } from '../components/atoms/Card';
import { Txt } from '../components/atoms/Txt';
import { Btn } from '../components/atoms/Btn';
import { Badge } from '../components/atoms/Badge';
import { KeyValue } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { Sheet } from '../components/molecules/Sheet';
import { Input } from '../components/atoms/Input';
import { useToast } from '../components/molecules/Toast';
import { ShareBillSheet } from '../components/organisms/ShareBillSheet';
import { ExpiryPill } from '../components/organisms/ExpiryPill';

export function SaleDetailScreen() {
  const { colors } = useTheme();
  const { db, version } = useDb();
  const { user, can } = useAuth();
  const nav = useNav();
  const toast = useToast();
  const { id } = useParams<{ id: string }>();
  const [shareOpen, setShareOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');

  const sale = id ? db.sales.byId(id) : undefined;
  const linkedReturns = useMemo(() => (sale ? returnsForSale(db, sale.id) : []), [db, version, sale?.id]);

  if (!sale) {
    return (
      <Screen title="Invoice">
        <EmptyState icon="receipt-outline" title="Bill not found" actionLabel="Back to bills" onAction={() => nav.go('sales')} />
      </Screen>
    );
  }

  const doCancel = () => {
    if (!user || !reason.trim()) {
      toast.error('Give a reason for cancelling');
      return;
    }
    cancelSale(db, sale.id, user, reason.trim());
    toast.success('Bill cancelled and stock restored');
    setCancelOpen(false);
    nav.go('sales');
  };

  return (
    <Screen
      title={sale.invoiceNo}
      subtitle={`${fmtDateTime(sale.date)} · billed by ${sale.userName}`}
      actions={
        <>
          <Btn title="Send / print" icon="share-outline" size="sm" onPress={() => setShareOpen(true)} />
          {can('return') && (sale.status === 'completed' || sale.status === 'partially-returned') ? (
            <Btn title="Return items" icon="swap-horizontal-outline" kind="outline" size="sm" onPress={() => nav.go('returns')} />
          ) : null}
          {can('delete-records') && sale.status !== 'cancelled' ? (
            <Btn title="Cancel bill" icon="close-circle-outline" kind="ghost" size="sm" onPress={() => setCancelOpen(true)} />
          ) : null}
        </>
      }
    >
      <Row>
        <View style={{ flex: 2, gap: spacing.lg }}>
          <Card title="Items" padded={false}>
            {sale.lines.map((line, i) => (
              <View key={`${line.productId}-${i}`} style={{ padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Txt variant="label">{line.name}</Txt>
                      {line.strength ? <Badge label={line.strength} tone="neutral" /> : null}
                      {line.returnedQty > 0 ? <Badge label={`${line.returnedQty} returned`} tone="danger" /> : null}
                    </View>
                    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Txt variant="caption" tone="muted">
                        Batch {line.batchNo} · Exp {fmtExpiry(line.expiry)} · HSN {line.hsn ?? '—'} · GST {line.gstRate}%
                      </Txt>
                      <ExpiryPill expiry={line.expiry} compact />
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Txt variant="label">{money(line.lineTotal)}</Txt>
                    <Txt variant="caption" tone="faint">
                      {line.qty} × {money(line.rate)}
                      {line.discountPct ? ` −${line.discountPct}%` : ''}
                    </Txt>
                  </View>
                </View>
              </View>
            ))}
          </Card>

          {linkedReturns.length ? (
            <Card title="Returns against this bill">
              <Stack gap={spacing.md}>
                {linkedReturns.map((r) => (
                  <View key={r.id} style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                        <Txt variant="label">{r.returnNo}</Txt>
                        <Badge label={r.kind} tone={r.kind === 'exchange' ? 'info' : 'warn'} />
                      </View>
                      <Txt variant="label" tone="danger">
                        -{money(r.refundTotal)}
                      </Txt>
                    </View>
                    <Txt variant="caption" tone="muted">
                      {fmtDateTime(r.date)} · {r.reason} · by {r.userName}
                    </Txt>
                    <Txt variant="caption" tone="faint">
                      {r.lines.map((l) => `${l.name} ×${l.qty}${l.restock ? '' : ' (written off)'}`).join(', ')}
                    </Txt>
                  </View>
                ))}
              </Stack>
            </Card>
          ) : null}
        </View>

        <View style={{ flex: 1, gap: spacing.lg }}>
          <Card title="Summary">
            <Stack gap={spacing.sm}>
              <KeyValue label="Status" value={<Badge label={sale.status} tone={sale.status === 'completed' ? 'ok' : 'warn'} />} />
              <Divider />
              <KeyValue label="Sub total" value={money(sale.subtotal)} />
              {sale.lineDiscountTotal > 0 ? <KeyValue label="Item discount" value={`-${money(sale.lineDiscountTotal)}`} tone="ok" /> : null}
              {sale.billDiscountAmount > 0 ? <KeyValue label="Bill discount" value={`-${money(sale.billDiscountAmount)}`} tone="ok" /> : null}
              <KeyValue label="Taxable" value={money(sale.taxableTotal)} />
              <KeyValue label="CGST" value={money(sale.cgst)} />
              <KeyValue label="SGST" value={money(sale.sgst)} />
              {sale.roundOff !== 0 ? <KeyValue label="Round off" value={money(sale.roundOff)} /> : null}
              <Divider />
              <KeyValue label="Total" value={money(sale.total)} bold tone="brand" />
              <KeyValue label="Paid" value={money(sale.paidTotal)} />
              {sale.dueAmount > 0 ? <KeyValue label="Balance due" value={money(sale.dueAmount)} tone="danger" bold /> : null}
            </Stack>
          </Card>

          <Card title="Payments">
            {sale.payments.length === 0 ? (
              <EmptyState icon="wallet-outline" title="Unpaid" compact />
            ) : (
              <Stack gap={spacing.sm}>
                {sale.payments.map((p, i) => (
                  <KeyValue key={i} label={`${p.method.toUpperCase()}${p.ref ? ` · ${p.ref}` : ''}`} value={money(p.amount)} />
                ))}
              </Stack>
            )}
          </Card>

          <Card title="Patient & prescription">
            <Stack gap={spacing.sm}>
              <KeyValue label="Patient" value={sale.customerName ?? 'Walk-in'} />
              {sale.patientId ? <KeyValue label="Patient ID" value={sale.patientId} /> : null}
              {sale.customerPhone ? <KeyValue label="Mobile" value={sale.customerPhone} /> : null}
              {sale.doctorName ? <KeyValue label="Doctor" value={sale.doctorName} /> : null}
              {sale.prescriptionRef ? <KeyValue label="Rx ref" value={sale.prescriptionRef} /> : null}
              {sale.customerId ? (
                <Btn title="Open patient record" size="sm" kind="ghost" onPress={() => nav.navigate('patient', { id: sale.customerId })} />
              ) : null}
            </Stack>
          </Card>
        </View>
      </Row>

      <ShareBillSheet visible={shareOpen} sale={sale} onClose={() => setShareOpen(false)} />

      <Sheet
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this bill?"
        subtitle="Stock will be returned to the shelf and the invoice marked cancelled."
        footer={
          <>
            <Btn title="Keep bill" kind="ghost" onPress={() => setCancelOpen(false)} />
            <Btn title="Cancel bill" kind="danger" onPress={doCancel} />
          </>
        }
      >
        <Input label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. billed by mistake" required />
      </Sheet>
    </Screen>
  );
}
