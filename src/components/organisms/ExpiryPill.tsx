import React from 'react';
import { Badge, BadgeTone } from '../atoms/Badge';
import { daysUntilExpiry, expiryStatus, fmtExpiry } from '../../utils/dates';
import { YearMonth } from '../../domain/types';

const TONE: Record<ReturnType<typeof expiryStatus>, BadgeTone> = {
  expired: 'danger',
  critical: 'danger',
  warning: 'warn',
  ok: 'ok',
};

/** Expiry chip used in search results, cart lines, stock lists and alerts. */
export function ExpiryPill({
  expiry,
  compact,
  criticalDays = 30,
  warnDays = 90,
}: {
  expiry: YearMonth;
  compact?: boolean;
  criticalDays?: number;
  warnDays?: number;
}) {
  const status = expiryStatus(expiry, criticalDays, warnDays);
  const days = daysUntilExpiry(expiry);

  const label =
    status === 'expired'
      ? compact
        ? 'Expired'
        : `Expired ${Math.abs(days)}d ago`
      : compact
        ? fmtExpiry(expiry)
        : `${fmtExpiry(expiry)} · ${days}d left`;

  if (status === 'ok' && compact) return <Badge label={fmtExpiry(expiry)} tone="neutral" />;

  return (
    <Badge
      label={label}
      tone={TONE[status]}
      icon={status === 'expired' ? 'close-circle' : status === 'ok' ? undefined : 'alert-circle'}
    />
  );
}

/** Stock level chip — one place decides what "low" looks like. */
export function StockPill({ onHand, reorderLevel }: { onHand: number; reorderLevel: number }) {
  const tone: BadgeTone = onHand <= 0 ? 'danger' : onHand <= reorderLevel ? 'warn' : 'ok';
  const label = onHand <= 0 ? 'Out of stock' : `${onHand} unit${onHand === 1 ? '' : 's'}`;
  return <Badge label={label} tone={tone} />;
}
