import { useI18n } from '@/lib/i18n';
import {
  FIRE_AREA_INTENSITY_MAX,
  FIRE_AREA_INTENSITY_MIN,
  FIRE_AREA_INTENSITY_STEP,
  useFireAreasStore,
} from './store';

/**
 * Sekcja modułu „Obszary ostrzału” w Ustawieniach → Wygląd.
 * Rejestrowana przez manifest modułu — znika razem z modułem.
 */
export function FireAreasAppearanceSection() {
  const { t } = useI18n();
  const intensity = useFireAreasStore((s) => s.intensity);
  const setIntensity = useFireAreasStore((s) => s.setIntensity);

  return (
    <div className="space-y-1.5 py-3" data-fire-area-appearance>
      <div className="text-xs font-medium text-[var(--text-primary)]">
        {t('appearance.fireAreas.title')}
      </div>
      <div className="flex items-center justify-between">
        <label
          htmlFor="appearance-fire-area-intensity"
          className="text-xs font-medium text-[var(--text-primary)]"
        >
          {t('appearance.fireAreas.intensity')}
        </label>
        <span className="font-mono text-[12px] tabular-nums text-[var(--text-primary)]">
          {intensity}%
        </span>
      </div>
      <input
        id="appearance-fire-area-intensity"
        data-fire-area-intensity
        type="range"
        min={FIRE_AREA_INTENSITY_MIN}
        max={FIRE_AREA_INTENSITY_MAX}
        step={FIRE_AREA_INTENSITY_STEP}
        value={intensity}
        onChange={(e) => setIntensity(Number(e.target.value))}
        className="h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
      />
      <div className="flex justify-between font-mono text-[9px] tabular-nums text-[var(--text-subtle)]">
        {Array.from(
          {
            length:
              (FIRE_AREA_INTENSITY_MAX - FIRE_AREA_INTENSITY_MIN) /
                FIRE_AREA_INTENSITY_STEP +
              1,
          },
          (_, i) => FIRE_AREA_INTENSITY_MIN + i * FIRE_AREA_INTENSITY_STEP
        ).map((value) => (
          <span key={value}>{value}</span>
        ))}
      </div>
      <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">
        {t('appearance.fireAreas.hint')}
      </p>
    </div>
  );
}
