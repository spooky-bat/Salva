import { useI18n, type MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import {
  CROSSHAIR_COLOR_HEX,
  CROSSHAIR_COLOR_ORDER,
  FLIGHT_LEAD_COLOR_HEX,
  FLIGHT_LEAD_COLOR_ORDER,
  MAP_STYLE_ORDER,
  MAP_STYLE_PRESETS,
  RANGE_DIM_PERCENT_MAX,
  RANGE_DIM_PERCENT_MIN,
  RANGE_DIM_PERCENT_STEP,
  useAppearanceStore,
  type CrosshairColorId,
  type FlightLeadColorId,
} from '@/lib/contracts/appearance';
import { ToggleRow } from './Controls';

const COLOR_KEYS: Record<CrosshairColorId, MessageKey> = {
  black: 'appearance.colors.black',
  green: 'appearance.colors.green',
  white: 'appearance.colors.white',
};

const FLIGHT_COLOR_KEYS: Record<FlightLeadColorId, MessageKey> = {
  dark: 'appearance.flightLeadColors.dark',
  gray: 'appearance.flightLeadColors.gray',
  light: 'appearance.flightLeadColors.light',
  cyan: 'appearance.flightLeadColors.cyan',
};

/**
 * Kategoria Ustawień „Wygląd”. Na razie pierwsza pozycja: wygląd celownika —
 * podgląd kształtu (krzyżyk 45 × 45 px, ramiona 5 px, luka 5 × 5 px, włosowe
 * linie wiodące) w wybranym kolorze oraz wybór koloru.
 */
export function AppearanceSettingsCategory() {
  const { t } = useI18n();
  const mapStyle = useAppearanceStore((s) => s.mapStyle);
  const setMapStyle = useAppearanceStore((s) => s.setMapStyle);
  const crosshairColor = useAppearanceStore((s) => s.crosshairColor);
  const setCrosshairColor = useAppearanceStore((s) => s.setCrosshairColor);
  const rangeRingDimOutside = useAppearanceStore(
    (s) => s.rangeRingDimOutside
  );
  const setRangeRingDimOutside = useAppearanceStore(
    (s) => s.setRangeRingDimOutside
  );
  const rangeRingDimPercent = useAppearanceStore(
    (s) => s.rangeRingDimPercent
  );
  const setRangeRingDimPercent = useAppearanceStore(
    (s) => s.setRangeRingDimPercent
  );
  const flightLeadColor = useAppearanceStore((s) => s.flightLeadColor);
  const setFlightLeadColor = useAppearanceStore((s) => s.setFlightLeadColor);
  const color = CROSSHAIR_COLOR_HEX[crosshairColor] ?? '#000000';

  return (
    <div
      data-settings-category="appearance"
      className="divide-y divide-[var(--border-subtle)]"
    >
      {/* Styl renderowania podkładu mapy — kafelki nad wyborem koloru celownika */}
      <div className="space-y-2.5 pb-3">
        <div className="text-xs font-medium text-[var(--text-primary)]">
          {t('appearance.mapStyle.title')}
        </div>
        <div
          role="group"
          aria-label={t('appearance.mapStyle.title')}
          className="grid grid-cols-2 gap-2"
        >
          {MAP_STYLE_ORDER.map((id) => {
            const preset = MAP_STYLE_PRESETS[id];
            const selected = mapStyle === id;
            const name = t(preset.labelKey);
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMapStyle(id)}
                aria-pressed={selected}
                aria-label={name}
                title={name}
                data-map-style={id}
                className={cn(
                  'flex min-h-[44px] cursor-pointer flex-col gap-1.5 rounded-[6px] border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--surface-hover)]'
                    : 'border-[var(--border-subtle)] bg-transparent hover:bg-[var(--surface-hover)]'
                )}
              >
                <span
                  aria-hidden="true"
                  className="relative block h-12 w-full overflow-hidden rounded-[4px] border border-[var(--border-subtle)]"
                  style={{ backgroundColor: preset.background }}
                >
                  <span
                    className="absolute inset-0 block"
                    style={{
                      opacity: preset.osm.opacity,
                      backgroundColor: preset.swatch,
                      filter: `saturate(${1 + preset.osm.saturation}) brightness(${Math.max(0.25, preset.osm.brightnessMax)}) contrast(${1 + preset.osm.contrast}) hue-rotate(${preset.osm.hueRotate}deg)`,
                    }}
                  />
                  <span
                    className="absolute inset-0 block"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.28) 55%, rgba(255,255,255,0.08) 100%)',
                    }}
                  />
                </span>
                <span
                  className={cn(
                    'font-mono text-[10px] uppercase tracking-[0.04em]',
                    selected
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)]'
                  )}
                >
                  {name}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">
          {t('appearance.mapStyle.hint')}
        </p>
      </div>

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
            className="grid min-w-0 flex-1 grid-cols-3 gap-1"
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

      {/* Kolor płaskiej linii wiodącej w czasie lotu pocisku */}
      <div className="py-3">
        <div className="mb-2 text-xs font-medium text-[var(--text-primary)]">
          {t('appearance.flightLead.title')}
        </div>
        <div
          role="group"
          aria-label={t('appearance.flightLead.colorLabel')}
          className="grid grid-cols-4 gap-1"
        >
          {FLIGHT_LEAD_COLOR_ORDER.map((id) => {
            const selected = flightLeadColor === id;
            const name = t(FLIGHT_COLOR_KEYS[id]);
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFlightLeadColor(id)}
                aria-pressed={selected}
                aria-label={name}
                title={name}
                data-flight-lead-color={id}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border-0 bg-transparent transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                  selected && 'bg-[var(--surface-hover)]'
                )}
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: FLIGHT_LEAD_COLOR_HEX[id] }}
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
        <p className="pt-2 text-[10px] leading-relaxed text-[var(--text-muted)]">
          {t('appearance.flightLead.hint')}
        </p>
      </div>

      {/* Przełącznik i jego suwak są jedną grupą — bez linii podziału między nimi */}
      <div data-range-dim-group>
        <ToggleRow
          label={t('appearance.rangeDimOutside')}
          hint={t('appearance.rangeDimOutsideHint', {
            percent: rangeRingDimPercent,
          })}
          checked={rangeRingDimOutside}
          onChange={setRangeRingDimOutside}
        />

        {rangeRingDimOutside && (
          <div className="space-y-1.5 pb-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="appearance-range-dim-percent"
              className="text-xs font-medium text-[var(--text-primary)]"
            >
              {t('appearance.rangeDimPercent')}
            </label>
            <span className="font-mono text-[12px] tabular-nums text-[var(--text-primary)]">
              {rangeRingDimPercent}%
            </span>
          </div>
          <input
            id="appearance-range-dim-percent"
            type="range"
            min={RANGE_DIM_PERCENT_MIN}
            max={RANGE_DIM_PERCENT_MAX}
            step={RANGE_DIM_PERCENT_STEP}
            value={rangeRingDimPercent}
            onChange={(e) => setRangeRingDimPercent(Number(e.target.value))}
            className="h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
          />
          <div className="flex justify-between font-mono text-[9px] tabular-nums text-[var(--text-subtle)]">
            {Array.from(
              {
                length:
                  (RANGE_DIM_PERCENT_MAX - RANGE_DIM_PERCENT_MIN) /
                    RANGE_DIM_PERCENT_STEP +
                  1,
              },
              (_, i) => RANGE_DIM_PERCENT_MIN + i * RANGE_DIM_PERCENT_STEP
            ).map((value) => (
              <span key={value}>{value}</span>
            ))}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
