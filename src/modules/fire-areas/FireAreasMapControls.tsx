import { Minus, Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  FIRE_AREA_MAX_RADIUS_M,
  FIRE_AREA_MIN_RADIUS_M,
  FIRE_AREA_RADIUS_STEP_M,
  useFireAreasStore,
} from './store';

/**
 * Kontrolka promienia tworzonego obszaru (podgląd pod kursorem):
 * − / + zmieniają promień o 100 m w zakresie 100–2000 m.
 */
export function FireAreasMapControls() {
  const { t } = useI18n();
  const pendingAdd = useFireAreasStore((s) => s.pendingAdd);
  const radiusM = useFireAreasStore((s) => s.pendingRadiusM);
  const adjustRadius = useFireAreasStore((s) => s.adjustPendingRadius);

  if (!pendingAdd) return null;

  const canDecrease = radiusM > FIRE_AREA_MIN_RADIUS_M;
  const canIncrease = radiusM < FIRE_AREA_MAX_RADIUS_M;

  return (
    <div
      data-fire-areas-radius-control
      className="pointer-events-auto absolute left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 border border-[var(--border-hover)] bg-[var(--surface-primary)] px-1 py-1 font-mono text-[11px] text-[var(--text-primary)]"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 74px)',
      }}
    >
      <button
        type="button"
        onClick={() => adjustRadius(-FIRE_AREA_RADIUS_STEP_M)}
        disabled={!canDecrease}
        title={t('fireAreas.radiusDecrease')}
        aria-label={t('fireAreas.radiusDecrease')}
        data-fire-areas-radius-decrease
        className="flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-none text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span
        data-fire-areas-radius-value
        className="min-w-[64px] text-center tabular-nums"
      >
        {radiusM} m
      </span>
      <button
        type="button"
        onClick={() => adjustRadius(FIRE_AREA_RADIUS_STEP_M)}
        disabled={!canIncrease}
        title={t('fireAreas.radiusIncrease')}
        aria-label={t('fireAreas.radiusIncrease')}
        data-fire-areas-radius-increase
        className="flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-none text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
