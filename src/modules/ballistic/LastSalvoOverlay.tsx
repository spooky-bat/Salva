import { X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import {
  selectUplinkCounters,
  useUplinkStore,
} from '@/lib/contracts/uplink';
import {
  formatDateTime,
  formatDistanceM,
  formatElevM,
} from '@/lib/geo/geometry';
import { formatAzimuthWithUnit } from '@/lib/geo/azimuth';
import { MAP_TEXT_PANEL_CLASS } from '@/components/mapTextPanel';
import { useBallisticStore } from './store';
import { useLastSalvoOverlayStore } from './lastSalvoOverlayState';

/**
 * Pływające okno „Ostatni ostrzał” po lewej stronie mapy (nakładka mapy),
 * stylizowane jak karta współrzędnych (GridHud): ciemny półprzezroczysty panel
 * mono z backdrop-blur, bez ramki. Przycisk X zamyka nakładkę (44×44 px) —
 * wtedy na pasku bocznym pojawia się ikona „Ostatni ostrzał”, która ją przywraca;
 * kolejne trafienie znów pokazuje nakładkę.
 * Włączane w Ustawienia → Ogólne; gdy włączone, karta w panelu Ostrzał jest ukryta.
 */
export function LastSalvoOverlay() {
  const { t } = useI18n();
  const fireModeActive = useFireModeStore((s) => s.active);
  const floating = useAppearanceStore((s) => s.lastSalvoFloating);
  const azimuthMils = useAppearanceStore((s) => s.azimuthMils);
  const showSalvo = useBallisticStore((s) => s.showSalvo);
  const latest = useBallisticStore((s) => s.salvos[0] ?? null);
  const uplinkLog = useUplinkStore((s) => s.log);
  const dismissedId = useLastSalvoOverlayStore((s) => s.dismissedId);
  const dismiss = useLastSalvoOverlayStore((s) => s.dismiss);

  // Karta tylko w trybie Ostrzał i tylko bezpośrednio po wykonanym strzale
  // (showSalvo jest ulotny — nie pokazuje karty po reloadzie z historii).
  if (
    !fireModeActive ||
    !showSalvo ||
    !floating ||
    !latest ||
    dismissedId === latest.id
  ) {
    return null;
  }

  const counters = selectUplinkCounters(uplinkLog);

  const rows: Array<{ label: string; value: string }> = [
    { label: t('ballistic.distance'), value: formatDistanceM(latest.distanceM) },
    {
      label: t('ballistic.azimuth'),
      value: formatAzimuthWithUnit(latest.azimuthDeg, azimuthMils),
    },
    { label: t('ballistic.deltaElev'), value: formatElevM(latest.deltaElevM) },
    { label: t('ballistic.impact'), value: latest.mgrs },
    { label: t('grids.wgs84'), value: latest.wgs84 },
  ];
  if (latest.impactElevM !== null) {
    rows.push({
      label: t('ballistic.impactElev'),
      value: formatElevM(latest.impactElevM),
    });
  }
  rows.push(
    {
      label: t('ballistic.uplinkLabel'),
      value: t('ballistic.uplinkMock'),
    },
    {
      label: t('ballistic.hitCounterLabel'),
      value: t('ballistic.hitCounterValue', {
        confirmed: counters.confirmed,
        sent: counters.sent,
      }),
    },
    {
      label: t('ballistic.hitAcksLabel'),
      value: String(counters.acks),
    },
    {
      label: t('location.updatedAt'),
      value: formatDateTime(latest.at),
    }
  );

  return (
    <div
      data-last-salvo-overlay
      className="pointer-events-none absolute z-30 flex max-w-[calc(100%_-_64px)] items-start gap-1.5"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 104px)',
        left: '8px',
      }}
    >
      <div className={`pointer-events-auto ${MAP_TEXT_PANEL_CLASS}`}>
        <div className="mb-0.5 uppercase tracking-[0.06em] text-[var(--text-muted)]">
          {t('ballistic.resultTitle')}
        </div>
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline gap-2 whitespace-nowrap"
          >
            <span className="shrink-0 text-[var(--text-muted)]">
              {row.label}
            </span>
            <span className="tabular-nums text-[var(--text-primary)]">
              {row.value}
            </span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => dismiss(latest.id)}
        title={t('common.close')}
        aria-label={t('common.close')}
        data-last-salvo-close
        className="pointer-events-auto flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border-0 bg-[var(--surface-primary)]/85 text-[var(--text-secondary)] backdrop-blur-sm transition-colors hover:bg-[var(--surface-hover)]/80 hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
      >
        <X className="h-4 w-4 shrink-0" />
      </button>
    </div>
  );
}
