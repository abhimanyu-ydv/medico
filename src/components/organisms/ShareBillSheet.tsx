import React, { useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { Sale } from '../../domain/types';
import { useSettings } from '../../state/DbContext';
import { receiptHtml, receiptText } from '../../services/receipt';
import { printHtml, sendSms, sendWhatsApp, shareText } from '../../services/share';
import { useToast } from '../molecules/Toast';
import { Sheet } from '../molecules/Sheet';
import { Btn } from '../atoms/Btn';
import { Input } from '../atoms/Input';
import { Txt } from '../atoms/Txt';
import { Stack } from '../atoms/Card';
import { money } from '../../utils/format';

/**
 * Deliver the bill: print (80 mm roll or A5), WhatsApp, SMS or share sheet.
 * Reused from the billing screen right after checkout and from any old
 * invoice in the bills list.
 */
export function ShareBillSheet({
  visible,
  sale,
  onClose,
  title = 'Send bill',
}: {
  visible: boolean;
  sale: Sale | null;
  onClose: () => void;
  title?: string;
}) {
  const settings = useSettings();
  const toast = useToast();
  const [phone, setPhone] = useState(sale?.customerPhone ?? '');
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    setPhone(sale?.customerPhone ?? '');
  }, [sale?.id, sale?.customerPhone]);

  if (!sale) return null;

  const text = receiptText(sale, settings);

  const run = async (fn: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(true);
    const result = await fn();
    setBusy(false);
    if (!result.ok) toast.error(result.message ?? 'Could not complete that');
    else if (result.message) toast.info(result.message);
    else toast.success('Sent');
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={`${sale.invoiceNo} · ${money(sale.total)}`} width={480}>
      <Stack gap={spacing.md}>
        <Input
          label="Send to mobile number"
          value={phone}
          onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, '').slice(0, 10))}
          placeholder="10-digit mobile"
          keyboardType="phone-pad"
          icon="logo-whatsapp"
          hint="Opens WhatsApp with the bill ready to send"
        />

        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          <Btn
            title="WhatsApp"
            icon="logo-whatsapp"
            kind="success"
            loading={busy}
            onPress={() => run(() => sendWhatsApp(phone, text))}
          />
          <Btn title="SMS" icon="chatbubble-outline" kind="secondary" onPress={() => run(() => sendSms(phone, text))} />
          <Btn
            title="Share"
            icon="share-outline"
            kind="secondary"
            onPress={async () => {
              await shareText(`Invoice ${sale.invoiceNo}`, text);
              toast.success('Shared');
            }}
          />
        </View>

        <View style={{ height: 1, backgroundColor: 'transparent' }} />

        <Txt variant="label" tone="muted">
          Print
        </Txt>
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          <Btn
            title="Thermal (80 mm)"
            icon="print-outline"
            kind="outline"
            onPress={() => run(async () => printHtml(receiptHtml(sale, settings, 'thermal'), text))}
          />
          <Btn
            title="A5 invoice"
            icon="document-text-outline"
            kind="outline"
            onPress={() => run(async () => printHtml(receiptHtml(sale, settings, 'a5'), text))}
          />
        </View>
      </Stack>
    </Sheet>
  );
}
