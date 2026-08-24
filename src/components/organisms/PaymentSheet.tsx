import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { Payment, PaymentMethod } from '../../domain/types';
import { PAYMENT_OPTIONS } from '../../domain/defaults';
import { money, round2, toNumber } from '../../utils/format';
import { paymentsTotal } from '../../services/pricing';
import { Sheet } from '../molecules/Sheet';
import { Txt } from '../atoms/Txt';
import { Btn, IconBtn } from '../atoms/Btn';
import { Input } from '../atoms/Input';
import { Card, Divider, Stack } from '../atoms/Card';
import { KeyValue } from '../molecules/Table';

/**
 * Take payment — any single method or a split across several
 * (₹500 cash + ₹250 UPI is an everyday counter scenario).
 * Handles cash tendered / change due and credit (khata) sales.
 */
export function PaymentSheet({
  visible,
  payable,
  onClose,
  onConfirm,
  allowCredit = true,
  confirmLabel = 'Complete sale',
}: {
  visible: boolean;
  payable: number;
  onClose: () => void;
  onConfirm: (payments: Payment[], meta: { due: number; tendered: number; change: number }) => void;
  allowCredit?: boolean;
  confirmLabel?: string;
}) {
  const { colors } = useTheme();
  const [payments, setPayments] = useState<Payment[]>([{ method: 'cash', amount: payable }]);
  const [tendered, setTendered] = useState('');

  useEffect(() => {
    if (visible) {
      setPayments([{ method: 'cash', amount: round2(payable) }]);
      setTendered('');
    }
  }, [visible, payable]);

  const paid = useMemo(() => paymentsTotal(payments), [payments]);
  const due = round2(payable - paid);
  const isCredit = payments.some((p) => p.method === 'credit');
  const cashAmount = payments.filter((p) => p.method === 'cash').reduce((s, p) => s + p.amount, 0);
  const tenderedNum = toNumber(tendered, 0);
  const change = tenderedNum > 0 ? round2(Math.max(0, tenderedNum - cashAmount)) : 0;

  const setRow = (i: number, patch: Partial<Payment>) =>
    setPayments((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));

  const addRow = () =>
    setPayments((prev) => [...prev, { method: prev.some((p) => p.method === 'cash') ? 'upi' : 'cash', amount: Math.max(0, due) }]);

  const removeRow = (i: number) => setPayments((prev) => prev.filter((_, idx) => idx !== i));

  /** Fill the remaining balance into this row — the most-used button here. */
  const fillBalance = (i: number) => setRow(i, { amount: round2((payments[i]?.amount ?? 0) + due) });

  const quickCash = [payable, Math.ceil(payable / 50) * 50, Math.ceil(payable / 100) * 100, Math.ceil(payable / 500) * 500]
    .filter((v, i, arr) => v > 0 && arr.indexOf(v) === i)
    .slice(0, 4);

  const canConfirm = Math.abs(due) < 0.01 || (isCredit && allowCredit) || due < 0;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Payment"
      subtitle={`Amount payable ${money(payable)}`}
      footer={
        <>
          <Btn title="Cancel" kind="ghost" onPress={onClose} />
          <Btn
            title={confirmLabel}
            icon="checkmark-circle-outline"
            disabled={!canConfirm}
            onPress={() => onConfirm(payments.filter((p) => p.amount > 0), { due: Math.max(0, due), tendered: tenderedNum, change })}
          />
        </>
      }
    >
      <Card flat padded={false} style={{ backgroundColor: colors.surfaceSunken, borderColor: 'transparent' }}>
        <View style={{ padding: spacing.lg, gap: spacing.sm }}>
          <KeyValue label="Bill total" value={money(payable)} bold />
          <KeyValue label="Entered" value={money(paid)} tone="brand" />
          <Divider />
          <KeyValue
            label={due > 0 ? 'Still to collect' : due < 0 ? 'Excess entered' : 'Balance'}
            value={money(Math.abs(due))}
            tone={due > 0.01 ? 'danger' : 'ok'}
            bold
          />
        </View>
      </Card>

      <Stack gap={spacing.md}>
        {payments.map((p, i) => {
          const option = PAYMENT_OPTIONS.find((o) => o.value === p.method)!;
          return (
            <Card key={i} flat style={{ borderColor: colors.border }}>
              <Stack gap={spacing.md}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Txt variant="label" tone="muted" style={{ flex: 1 }}>
                    Payment {i + 1}
                  </Txt>
                  {payments.length > 1 ? <IconBtn icon="trash-outline" tone="danger" onPress={() => removeRow(i)} label="Remove" /> : null}
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {PAYMENT_OPTIONS.filter((o) => allowCredit || o.value !== 'credit').map((o) => {
                    const active = o.value === p.method;
                    return (
                      <Pressable
                        key={o.value}
                        onPress={() => setRow(i, { method: o.value as PaymentMethod, ref: undefined })}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.sm,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: active ? colors.brand : colors.border,
                          backgroundColor: active ? colors.brandSoft : colors.surface,
                        }}
                      >
                        <Ionicons name={o.icon as any} size={14} color={active ? colors.brandDark : colors.textMuted} />
                        <Txt variant="caption" tone={active ? 'brand' : 'muted'}>
                          {o.label}
                        </Txt>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-end' }}>
                  <Input
                    label="Amount"
                    value={String(p.amount ?? '')}
                    onChangeText={(t) => setRow(i, { amount: toNumber(t, 0) })}
                    keyboardType="decimal-pad"
                    style={{ flex: 1 }}
                  />
                  <Btn title="Balance" kind="secondary" size="sm" onPress={() => fillBalance(i)} style={{ marginBottom: 2 }} />
                </View>

                {option.needsRef ? (
                  <Input
                    label={p.method === 'card' ? 'Last 4 digits / approval code' : 'Reference / transaction id'}
                    value={p.ref ?? ''}
                    onChangeText={(t) => setRow(i, { ref: t })}
                    placeholder={p.method === 'upi' ? 'UPI txn id' : 'Optional'}
                    autoCapitalize="characters"
                  />
                ) : null}
              </Stack>
            </Card>
          );
        })}

        <Btn title="Split into another payment" icon="add" kind="outline" size="sm" onPress={addRow} />
      </Stack>

      {cashAmount > 0 ? (
        <Card title="Cash tendered" flat>
          <Stack gap={spacing.md}>
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              {quickCash.map((v) => (
                <Btn key={v} title={money(v)} kind="secondary" size="sm" onPress={() => setTendered(String(v))} />
              ))}
            </View>
            <Input
              label="Cash received from customer"
              value={tendered}
              onChangeText={setTendered}
              keyboardType="decimal-pad"
              placeholder={String(cashAmount)}
            />
            {change > 0 ? (
              <View
                style={{
                  padding: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: colors.okSoft,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                }}
              >
                <Txt variant="label" tone="ok">
                  Change to return
                </Txt>
                <Txt variant="subheading" tone="ok">
                  {money(change)}
                </Txt>
              </View>
            ) : null}
          </Stack>
        </Card>
      ) : null}

      {isCredit && due > 0.01 ? (
        <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.warnSoft }}>
          <Txt variant="caption" tone="warn">
            {money(due)} will be added to the patient's khata (credit). A patient must be attached to the bill.
          </Txt>
        </View>
      ) : null}
    </Sheet>
  );
}
