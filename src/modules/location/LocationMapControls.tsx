import { ArrowDownToLine, Satellite } from 'lucide-react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useLocationStore } from '@/lib/contracts/location';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { useMapRuntime } from '@/lib/map/runtime';
import { startMockLocationPick } from '@/lib/location/mockPick';

/**
 * Przyciski GPS na dole mapy, na prawo od celownika centrowania widoku:
 * - GPS (ikona satelity + napis) — włącza/wyłącza lokalizację i pokazuje status
 *   kolorem: czerwony (wyłączona / błąd), pomarańczowy (łączenie / słaba), zielony (dobra);
 * - ręczne ustawienie pozycji na mapie (strzałka w dół w poziomą linię) — pozwala
 *   też nadpisać pozycję z GPS (mock GPS); widoczność włączana w Ustawienia →
 *   Deweloperskie („Ręczna lokalizacja (mock GPS)”).
 */
export function LocationMapControls() {
  const { t } = useI18n();
  const enabled = useLocationStore((s) => s.enabled);
  const status = useLocationStore((s) => s.status);
  const setEnabled = useLocationStore((s) => s.setEnabled);
  const showManualButton = useDevPrefsStore(
    (s) => s.showManualLocationButton
  );
  const mapReady = useMapRuntime((s) => s.ready);

  const statusLabel = t(`location.status.${status}` as MessageKey);
  const tone =
    status === 'good'
      ? 'var(--status-clear)'
      : status === 'connecting' || status === 'weak'
        ? 'var(--status-warning)'
        : 'var(--status-blocked)';
  const actionLabel = enabled ? t('location.disable') : t('location.enable');

  const handleManualPosition = () => {
    startMockLocationPick(
      'location-manual-position',
      t('location.manualPickHint')
    );
  };

  return (
    <div
      className="pointer-events-none absolute left-[58px] z-20 flex items-start gap-1.5"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
      }}
    >
      <button
        type="button"
        onClick={() => setEnabled(!enabled)}
        title={`${t('location.title')}: ${statusLabel} — ${actionLabel}`}
        aria-label={`${t('location.gpsShort')} — ${statusLabel}`}
        aria-pressed={enabled}
        data-location-gps
        data-location-status={status}
        className="pointer-events-auto flex h-11 min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[6px] border-0 bg-transparent px-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        style={{ color: tone }}
      >
        <Satellite className="h-5 w-5 shrink-0" />
        <span className="font-mono text-[11px] font-semibold leading-none tracking-[0.04em]">
          {t('location.gpsShort')}
        </span>
      </button>

      {showManualButton && (
        <button
          type="button"
          onClick={handleManualPosition}
          disabled={!mapReady}
          title={t('location.manualSet')}
          aria-label={t('location.manualSet')}
          data-location-manual
          className="pointer-events-auto flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--text-primary)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowDownToLine className="h-[22px] w-[22px] shrink-0" />
        </button>
      )}
    </div>
  );
}
