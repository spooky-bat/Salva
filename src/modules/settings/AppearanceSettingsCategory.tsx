import { useI18n, type MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import {
  CROSSHAIR_COLOR_HEX,
  CROSSHAIR_COLOR_ORDER,
  useAppearanceStore,
  type CrosshairColorId,
} from '@/lib/contracts/appearance';
import { ToggleRow } from './Controls';

const COLOR_KEYS: Record<CrosshairColorId, MessageKey> = {
  black: 'appearance.colors.black',
  red: 'appearance.colors.red',
  green: 'appearance.colors.green',
  white: 'appearance.colors.white',
};

/**
 * Kategoria Ustawień „Wygląd”. Na razie pierwsza pozycja: wygląd celownika —
 * podgląd kształtu (krzyżyk 45 × 45 px, ramiona 5 px, luka 5 × 5 px, włosowe
 * linie wiodące) w wybranym kolorze oraz wybór koloru.
 */
export function AppearanceSettingsCategory() {
  const { t } = useI18n();
  const crosshairColor = useAppearanceStore((s) => s.crosshairColor);
  const setCrosshairColor = useAppearanceStore((s) => s.setCrosshairColor);
  const rangeRingDimOutside = useAppearanceStore(
    (s) => s.rangeRingDimOutside
  );
  const setRangeRingDimOutside = useAppearanceStore(
    (s) => s.setRangeRingDimOutside
  );
  const color = CROSSHAIR_COLOR_HEX[crosshairColor] ?? '#000000';

  return (
    <div
      data-settings-category="appearance"
      className="divide-y divide-[var(--border-subtle)]"
    >
      <div className="space-y-2.5 pb-3">
        <div className="text-xs font-medium text-[var(--text-primary)]">
          {t('appearance.crosshair.title')}
        </div>

        {/* Podgląd celownika w skali 1:1 (viewBox 400 × 104, środek 200.5, 52.5) */}
        <div
          data-crosshair-preview
          className="overflow-hidden rounded-[6px]"
          style={{
            background: 'linear-gradient(135deg, #363b37 0%, #2a2f2c 100%)',
          }}
        >
          <svg
            viewBox="0 0 400 104"
            preserveAspectRatio="xMidYMid slice"
            role="img"
            aria-label={t('appearance.crosshair.previewLabel')}
            className="block h-[104px] w-full"
            shapeRendering="crispEdges"
          >
            {/* Włosowe linie wiodące (1 px), z przerwą 5 px na środkowy kwadracik */}
            <g stroke={color} strokeWidth={1}>
              <line x1={0} y1={52} x2={198} y2={52} />
              <line x1={203} y1={52} x2={400} y2={52} />
              <line x1={200} y1={0} x2={200} y2={48} />
              <line x1={200} y1={53} x2={200} y2={104} />
            </g>
            {/* Krzyżyk 45 × 45 px: ramiona 20 × 5 px, luka 5 × 5 px */}
            <g fill={color}>
              <rect x={178} y={50} width={20} height={5} />
              <rect x={203} y={50} width={20} height={5} />
              <rect x={198} y={30} width={5} height={20} />
              <rect x={198} y={53} width={5} height={20} />
            </g>
          </svg>
        </div>

        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="w-11 shrink-0 font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--text-muted)]"
          >
            {t('appearance.crosshair.colorShort')}
          </span>
          <div
            role="group"
            aria-label={t('appearance.crosshair.colorLabel')}
            className="grid min-w-0 flex-1 grid-cols-4 gap-1"
          >
            {CROSSHAIR_COLOR_ORDER.map((id) => {
              const selected = crosshairColor === id;
              const name = t(COLOR_KEYS[id]);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCrosshairColor(id)}
                  aria-pressed={selected}
                  aria-label={name}
                  title={name}
                  data-crosshair-color={id}
                  className={cn(
                    'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border-0 bg-transparent transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                    selected && 'bg-[var(--surface-hover)]'
                  )}
                >
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: CROSSHAIR_COLOR_HEX[id] }}
                    className={cn(
                      'h-6 w-6 shrink-0 rounded-[4px] border border-[var(--border-strong)]',
                      selected &&
                        'ring-2 ring-[var(--accent-primary)] ring-offset-2 ring-offset-[var(--surface-primary)]'
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="pt-3 text-[10px] leading-relaxed text-[var(--text-muted)]">
        {t('appearance.crosshair.hint')}
      </p>

      <ToggleRow
        label={t('appearance.rangeDimOutside')}
        hint={t('appearance.rangeDimOutsideHint')}
        checked={rangeRingDimOutside}
        onChange={setRangeRingDimOutside}
      />
    </div>
  );
}
