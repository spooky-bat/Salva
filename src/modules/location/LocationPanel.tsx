import { Crosshair, MapPin } from 'lucide-react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useLocationStore } from '@/lib/contracts/location';
import {
  formatMgrs,
  formatUtm,
  formatWgs84,
} from '@/lib/geo/coords';
import { formatDateTime } from '@/lib/geo/geometry';
import { useMapRuntime } from '@/lib/map/runtime';
import { ActionButton, Notice, ReadoutRow, SectionCard } from '@/components/ui';

const STATUS_TONE: Record<string, string> = {
  off: 'bg-[var(--text-subtle)]',
  connecting: 'bg-[var(--accent-cyan)]',
  good: 'bg-[var(--status-clear)]',
  weak: 'bg-[var(--status-warning)]',
  error: 'bg-[var(--status-blocked)]',
};

export function LocationPanel() {
  const { t } = useI18n();
  const enabled = useLocationStore((s) => s.enabled);
  const status = useLocationStore((s) => s.status);
  const errorReason = useLocationStore((s) => s.errorReason);
  const position = useLocationStore((s) => s.position);
  const mock = useLocationStore((s) => s.mock);
  const setEnabled = useLocationStore((s) => s.setEnabled);
  const map = useMapRuntime((s) => s.map);

  const statusLabel = t(`location.status.${status}` as MessageKey);
  const errorLabel = errorReason
    ? t(`location.error.${errorReason}` as MessageKey)
    : null;

  const handleRecenter = () => {
    if (!map || !position) return;
    map.flyTo({
      center: [position.lon, position.lat],
      zoom: Math.max(map.getZoom(), 14),
      duration: 800,
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
        {t('location.description')}
      </p>

      <SectionCard
        title={t('location.title')}
        action={
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[var(--text-secondary)]">
            <span
              className={`inline-block h-2 w-2 rounded-full ${STATUS_TONE[status] ?? STATUS_TONE.off}`}
            />
            {statusLabel}
          </span>
        }
      >
        {mock && <Notice tone="warn">{t('location.mockNotice')}</Notice>}
        {errorLabel && <Notice tone="error">{errorLabel}</Notice>}
        {enabled && !position && !errorReason && (
          <Notice tone="muted">{t('location.noFix')}</Notice>
        )}

        {position && (
          <div className="space-y-1.5">
            <ReadoutRow
              label={t('location.mgrs')}
              value={formatMgrs(position.lat, position.lon, 1)}
              valueClassName="text-[var(--status-clear)]"
            />
            <ReadoutRow
              label={t('location.utm')}
              value={formatUtm(position.lat, position.lon)}
            />
            <ReadoutRow
              label={t('location.latLon')}
              value={formatWgs84(position.lat, position.lon, 6)}
            />
            <ReadoutRow
              label={t('location.accuracy')}
              value={`±${Math.round(position.accuracyM)} m`}
            />
            {position.altitudeM !== null && (
              <ReadoutRow
                label={t('location.altitude')}
                value={`${Math.round(position.altitudeM)} m`}
              />
            )}
            <ReadoutRow
              label={t('location.updatedAt')}
              value={formatDateTime(position.updatedAt)}
              valueClassName="text-[var(--text-muted)]"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 pt-0.5">
          <ActionButton
            variant={enabled ? 'secondary' : 'primary'}
            onClick={() => setEnabled(!enabled)}
          >
            <MapPin className="h-4 w-4" />
            {enabled ? t('location.disable') : t('location.enable')}
          </ActionButton>
          <ActionButton
            onClick={handleRecenter}
            disabled={!position}
          >
            <Crosshair className="h-4 w-4" />
            {t('location.recenter')}
          </ActionButton>
        </div>
      </SectionCard>
    </div>
  );
}
