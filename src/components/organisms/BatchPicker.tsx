import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { Batch, Product } from '../../domain/types';
import { useDb } from '../../state/DbContext';
import { allBatches, isSellable } from '../../services/stock';
import { money } from '../../utils/format';
import { fmtExpiry } from '../../utils/dates';
import { Sheet } from '../molecules/Sheet';
import { Txt } from '../atoms/Txt';
import { Badge } from '../atoms/Badge';
import { EmptyState } from '../molecules/EmptyState';
import { ExpiryPill } from './ExpiryPill';

/**
 * Choose which physical batch to dispense from.
 * Defaults to FEFO but lets the pharmacist override — sometimes the customer
 * is handed the strip that's already open on the counter.
 */
export function BatchPicker({
  visible,
  product,
  selectedBatchId,
  onSelect,
  onClose,
  allowExpired = false,
}: {
  visible: boolean;
  product: Product | null;
  selectedBatchId?: string;
  onSelect: (batch: Batch) => void;
  onClose: () => void;
  allowExpired?: boolean;
}) {
  const { colors } = useTheme();
  const { db, version } = useDb();
  // hooks must run on every render — `product` is null while the sheet is closed
  const batches = React.useMemo(() => (product ? allBatches(db, product.id) : []), [db, version, product?.id]);

  if (!product) return null;

  return (
    <Sheet visible={visible} onClose={onClose} title={`Batches — ${product.name}`} subtitle="First expiring is picked by default (FEFO)">
      {batches.length === 0 ? (
        <EmptyState icon="cube-outline" title="No batches yet" message="Receive stock for this product to start selling it." compact />
      ) : (
        <ScrollView style={{ maxHeight: 420 }}>
          <View style={{ gap: spacing.sm }}>
            {batches.map((batch) => {
              const sellable = isSellable(batch);
              const disabled = !sellable && !allowExpired;
              const active = batch.id === selectedBatchId;
              return (
                <Pressable
                  key={batch.id}
                  disabled={disabled}
                  onPress={() => {
                    onSelect(batch);
                    onClose();
                  }}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    padding: spacing.md,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: active ? colors.brand : colors.border,
                    backgroundColor: pressed ? colors.surfaceSunken : active ? colors.brandSoft : colors.surface,
                    opacity: disabled ? 0.5 : 1,
                  })}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Txt variant="label">Batch {batch.batchNo}</Txt>
                      <ExpiryPill expiry={batch.expiry} />
                      {batch.blocked ? <Badge label="Blocked" tone="danger" /> : null}
                    </View>
                    <Txt variant="caption" tone="muted">
                      Exp {fmtExpiry(batch.expiry)} · {batch.qty} unit(s) on hand · cost {money(batch.purchasePrice)}
                    </Txt>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Txt variant="label" tone="brand">
                      {money(batch.sellingPrice || batch.mrp)}
                    </Txt>
                    <Txt variant="caption" tone="faint">
                      MRP {money(batch.mrp)}
                    </Txt>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </Sheet>
  );
}
