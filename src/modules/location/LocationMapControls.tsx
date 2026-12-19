import { Satellite } from 'lucide-react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useLocationStore } from '@/lib/contracts/location';

/**
 * Przycisk GPS na dole mapy, na prawo od celownika centrowania widoku.
 * Włącza/wyłącza lokalizację i pokazuje status połączenia kolorem:
 * czerwony (wyłączona / błąd), pomarańczowy (łączenie / słaba), zielony (dobra).
 */
export function LocationMapControls() {
  const { t } = useI18n();
  const enabled = useLocationStore((s) => s.enabled);
  const status = useLocationStore((s) => s.status);
  const setEnabled = useLocationStore((s) => s.setEnabled);

  const statusLabel = t(`location.status.${status}` as MessageKey);
  const tone =
    status === 'good'
      ? 'var(--status-clear)'
      : status === 'connecting' || status === 'weak'
        ? 'var(--status-warning)'
        : 'var(--status-blocked)';
  const actionLabel = enabled ? t('location.disable') : t('location.enable');

  return (
    <button
      type="button"
      onClick={() => setEnabled(!enabled)}
      title={`${t('location.title')}: ${statusLabel} — ${actionLabel}`}
      aria-label={`${t('location.gpsShort')} — ${statusLabel}`}
      aria-pressed={enabled}
      data-location-gps
      data-location-status={status}
      className="pointer-events-auto absolute left-[58px] z-20 flex h-11 min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[6px] border-0 bg-transparent px-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
        color: tone,
      }}
    >
      <Satellite className="h-5 w-5 shrink-0" />
      <span className="font-mono text-[11px] font-semibold leading-none tracking-[0.04em]">
        {t('location.gpsShort')}
      </span>
    </button>
  );
}
