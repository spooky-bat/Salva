import { useI18n } from '@/lib/i18n';
import type { UplinkCounters } from '@/lib/contracts/uplink';
import {
  formatDateTime,
  formatDistanceM,
  formatElevM,
} from '@/lib/geo/geometry';
import { formatAzimuthWithUnit } from '@/lib/geo/azimuth';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { ReadoutRow } from '@/components/ui';
import type { SalvoResult } from './store';

/** Wiersze wyniku ostatniego ostrzału — wspólne dla karty w panelu i nakładki na mapie. */
export function LastSalvoReadout({
  salvo,
  counters,
}: {
  salvo: SalvoResult;
  counters: UplinkCounters;
}) {
  const { t } = useI18n();
  const azimuthMils = useAppearanceStore((s) => s.azimuthMils);

  return (
    <div className="space-y-1.5">
      <ReadoutRow
        label={t('ballistic.distance')}
        value={formatDistanceM(salvo.distanceM)}
      />
      <ReadoutRow
        label={t('ballistic.azimuth')}
        value={formatAzimuthWithUnit(salvo.azimuthDeg, azimuthMils)}
        valueClassName="text-[var(--accent-cyan)]"
      />
      <ReadoutRow
        label={t('ballistic.deltaElev')}
        value={formatElevM(salvo.deltaElevM)}
      />
      <ReadoutRow
        label={t('ballistic.impact')}
        value={salvo.mgrs}
        valueClassName="text-[var(--status-blocked)]"
      />
      <ReadoutRow label={t('grids.wgs84')} value={salvo.wgs84} />
      {salvo.impactElevM !== null && (
        <ReadoutRow
          label={t('ballistic.impactElev')}
          value={formatElevM(salvo.impactElevM)}
        />
      )}
      <ReadoutRow
        label={t('ballistic.uplinkLabel')}
        value={t('ballistic.uplinkMock')}
        valueClassName="text-[var(--text-muted)]"
      />
      <ReadoutRow
        label={t('ballistic.hitCounterLabel')}
        value={t('ballistic.hitCounterValue', {
          confirmed: counters.confirmed,
          sent: counters.sent,
        })}
        valueClassName={
          counters.confirmed > 0
            ? 'text-[var(--status-clear)]'
            : 'text-[var(--text-muted)]'
        }
      />
      <ReadoutRow
        label={t('ballistic.hitAcksLabel')}
        value={String(counters.acks)}
        valueClassName={
          counters.acks > 0
            ? 'text-[var(--status-clear)]'
            : 'text-[var(--text-muted)]'
        }
      />
      <ReadoutRow
        label={t('location.updatedAt')}
        value={formatDateTime(salvo.at)}
        valueClassName="text-[var(--text-muted)]"
      />
    </div>
  );
}
