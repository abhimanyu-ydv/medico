import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { spacing } from '../theme/tokens';
import { Settings } from '../domain/types';
import { useDb } from '../state/DbContext';
import { useTheme } from '../theme/ThemeProvider';
import { downloadFile } from '../services/share';
import { money, toNumber } from '../utils/format';
import { Screen, Row } from '../components/molecules/Screen';
import { Card, Divider, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Segmented } from '../components/atoms/Select';
import { Btn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { KeyValue } from '../components/molecules/Table';
import { useToast } from '../components/molecules/Toast';
import { inventoryValuation } from '../services/stock';

/** Store profile, invoice numbering, tax behaviour and data backup. */
export function SettingsScreen() {
  const { db, version } = useDb();
  const { scheme, setScheme } = useTheme();
  const toast = useToast();
  const [draft, setDraft] = useState<Settings>({ ...db.settings });
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async () => {
    setBusy(true);
    await db.saveSettings(draft);
    setBusy(false);
    toast.success('Settings saved');
  };

  const backup = async () => {
    await db.flushAll();
    const dump = JSON.stringify(db.exportAll(), null, 2);
    const name = `medico-backup-${new Date().toISOString().slice(0, 10)}.json`;
    if (downloadFile(name, dump)) toast.success(`${name} downloaded`);
    else toast.info('Backup download is available on the web build');
  };

  const stats = {
    products: db.products.count(),
    batches: db.batches.count(),
    sales: db.sales.count(),
    patients: db.customers.count(),
    returns: db.returns.count(),
    valuation: inventoryValuation(db),
  };

  return (
    <Screen
      title="Settings"
      subtitle="Store identity, invoice rules and data"
      actions={<Btn title="Save changes" icon="save-outline" onPress={save} loading={busy} size="sm" />}
    >
      <Row>
        <View style={{ flex: 2, gap: spacing.lg }}>
          <Card title="Store profile" subtitle="Printed on every invoice">
            <Stack gap={spacing.md}>
              <Input label="Store name" value={draft.storeName} onChangeText={(t) => set('storeName', t)} required />
              <Input label="Tagline" value={draft.tagline ?? ''} onChangeText={(t) => set('tagline', t)} />
              <Input label="Address" value={draft.address} onChangeText={(t) => set('address', t)} multiline />
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Input label="Phone" value={draft.phone} onChangeText={(t) => set('phone', t)} keyboardType="phone-pad" style={{ flex: 1, minWidth: 160 }} />
                <Input label="Email" value={draft.email ?? ''} onChangeText={(t) => set('email', t)} keyboardType="email-address" autoCapitalize="none" style={{ flex: 1, minWidth: 180 }} />
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Input label="GSTIN" value={draft.gstin ?? ''} onChangeText={(t) => set('gstin', t)} autoCapitalize="characters" style={{ flex: 1, minWidth: 180 }} />
                <Input label="Drug licence no." value={draft.drugLicenseNo ?? ''} onChangeText={(t) => set('drugLicenseNo', t)} autoCapitalize="characters" style={{ flex: 1, minWidth: 200 }} />
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Input label="Pharmacist name" value={draft.pharmacistName ?? ''} onChangeText={(t) => set('pharmacistName', t)} style={{ flex: 1, minWidth: 180 }} />
                <Input label="Pharmacist reg. no." value={draft.pharmacistRegNo ?? ''} onChangeText={(t) => set('pharmacistRegNo', t)} style={{ flex: 1, minWidth: 180 }} />
              </View>
              <Input label="Bill footer message" value={draft.billFooter} onChangeText={(t) => set('billFooter', t)} multiline />
            </Stack>
          </Card>

          <Card title="Billing rules">
            <Stack gap={spacing.md}>
              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Input label="Invoice prefix" value={draft.invoicePrefix} onChangeText={(t) => set('invoicePrefix', t)} style={{ flex: 1, minWidth: 140 }} />
                <Input label="Return prefix" value={draft.returnPrefix} onChangeText={(t) => set('returnPrefix', t)} style={{ flex: 1, minWidth: 140 }} />
                <Input label="Patient ID prefix" value={draft.patientPrefix} onChangeText={(t) => set('patientPrefix', t)} style={{ flex: 1, minWidth: 140 }} />
              </View>

              <Divider />

              <View>
                <Txt variant="label" tone="muted">
                  MRP includes GST
                </Txt>
                <Txt variant="caption" tone="faint" style={{ marginBottom: spacing.sm }}>
                  Standard for Indian retail — tax is back-calculated out of the MRP.
                </Txt>
                <Segmented
                  value={draft.pricesIncludeTax ? 'yes' : 'no'}
                  options={[
                    { value: 'yes', label: 'Inclusive' },
                    { value: 'no', label: 'Exclusive' },
                  ]}
                  onChange={(v) => set('pricesIncludeTax', v === 'yes')}
                />
              </View>

              <View>
                <Txt variant="label" tone="muted" style={{ marginBottom: spacing.sm }}>
                  Round the bill total to the nearest rupee
                </Txt>
                <Segmented
                  value={draft.roundOffEnabled ? 'yes' : 'no'}
                  options={[
                    { value: 'yes', label: 'Round off' },
                    { value: 'no', label: 'Exact paise' },
                  ]}
                  onChange={(v) => set('roundOffEnabled', v === 'yes')}
                />
              </View>

              <View>
                <Txt variant="label" tone="muted" style={{ marginBottom: spacing.sm }}>
                  Allow billing below available stock
                </Txt>
                <Segmented
                  value={draft.allowNegativeStock ? 'yes' : 'no'}
                  options={[
                    { value: 'no', label: 'Block (recommended)' },
                    { value: 'yes', label: 'Allow' },
                  ]}
                  onChange={(v) => set('allowNegativeStock', v === 'yes')}
                />
              </View>

              <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
                <Input
                  label="Return window (days)"
                  value={String(draft.returnWindowDays)}
                  onChangeText={(t) => set('returnWindowDays', toNumber(t, 30))}
                  keyboardType="number-pad"
                  style={{ flex: 1, minWidth: 150 }}
                />
                <Input
                  label="Loyalty points per ₹100"
                  value={String(draft.loyaltyPointsPerHundred)}
                  onChangeText={(t) => set('loyaltyPointsPerHundred', toNumber(t, 1))}
                  keyboardType="number-pad"
                  style={{ flex: 1, minWidth: 150 }}
                />
              </View>
            </Stack>
          </Card>

          <Card title="Stock alerts">
            <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
              <Input
                label="Warn before expiry (days)"
                value={String(draft.expiryWarnDays)}
                onChangeText={(t) => set('expiryWarnDays', toNumber(t, 90))}
                keyboardType="number-pad"
                style={{ flex: 1, minWidth: 160 }}
              />
              <Input
                label="Critical before expiry (days)"
                value={String(draft.expiryCriticalDays)}
                onChangeText={(t) => set('expiryCriticalDays', toNumber(t, 30))}
                keyboardType="number-pad"
                style={{ flex: 1, minWidth: 170 }}
              />
              <Input
                label="Default reorder level"
                value={String(draft.defaultReorderLevel)}
                onChangeText={(t) => set('defaultReorderLevel', toNumber(t, 10))}
                keyboardType="number-pad"
                style={{ flex: 1, minWidth: 160 }}
              />
            </View>
          </Card>
        </View>

        <View style={{ flex: 1, gap: spacing.lg }}>
          <Card title="Appearance">
            <Segmented
              value={scheme}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              onChange={(v) => setScheme(v as 'light' | 'dark')}
            />
          </Card>

          <Card title="Your data" subtitle="Everything is stored on this device">
            <Stack gap={spacing.sm}>
              <KeyValue label="Products" value={String(stats.products)} />
              <KeyValue label="Batches" value={String(stats.batches)} />
              <KeyValue label="Patients" value={String(stats.patients)} />
              <KeyValue label="Bills" value={String(stats.sales)} />
              <KeyValue label="Returns" value={String(stats.returns)} />
              <Divider />
              <KeyValue label="Stock value" value={money(stats.valuation.cost)} bold />
              <Divider />
              <Btn title="Download backup (JSON)" icon="cloud-download-outline" kind="outline" full onPress={backup} />
              <Txt variant="caption" tone="faint">
                Take a backup weekly. Restoring a backup replaces everything currently in the app — see the README for the
                {' '}restore helper and for moving to a shared cloud database.
              </Txt>
            </Stack>
          </Card>

          <Card title="Invoice counters">
            <Stack gap={spacing.sm}>
              <KeyValue label="Next invoice" value={`${draft.invoicePrefix}${String(db.settings.invoiceCounter + 1).padStart(6, '0')}`} />
              <KeyValue label="Next return" value={`${draft.returnPrefix}${String(db.settings.returnCounter + 1).padStart(6, '0')}`} />
              <KeyValue label="Next patient ID" value={`${draft.patientPrefix}${String(db.settings.patientCounter + 1).padStart(6, '0')}`} />
            </Stack>
          </Card>

          <Card title="About">
            <Stack gap={spacing.sm}>
              <KeyValue label="Platform" value={Platform.OS} />
              <KeyValue label="Version" value="1.0.0" />
              <Txt variant="caption" tone="faint">
                Medico runs from one codebase on web, Android, iOS and desktop.
              </Txt>
            </Stack>
          </Card>
        </View>
      </Row>
    </Screen>
  );
}
