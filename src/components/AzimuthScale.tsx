import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useI18n } from '@/lib/i18n';
import { useMapRuntime } from '@/lib/map/runtime';

/** Szerokość widocznego okna skali (px). */
const SCALE_WIDTH_PX = 260;
/** Skala: piksele na stopień (co 10° = 50 px — miejsce na etykietę). */
const PX_PER_DEGREE = 5;
/** Połowa widocznego zakresu w stopniach (260 / 2 / 5 = 26°). */
const HALF_RANGE_DEG = SCALE_WIDTH_PX / 2 / PX_PER_DEGREE;
/** Wysokość skali (px): etykiety u góry, kreski i linia bazowa u dołu. */
const SCALE_HEIGHT_PX = 46;
const BASELINE_Y = 40;
const CENTER_X = SCALE_WIDTH_PX / 2;

function normalizeAzimuth(deg: number): number {
  return ((Math.round(deg) % 360) + 360) % 360;
}

/**
 * Skala azymutu na górze mapy, w miejscu gdzie kończy się pionowa linia
 * celownika środkowego. Pokazuje azymut, w który wskazuje góra ekranu
 * (obrót mapy), w kolorze aktualnego celownika — cienkie kreski włosowe
 * (co 5°, dłuższe co 10°) i etykiety w stopniach stylizowane jak etykiety
 * siatki mapy. Włączenie: Ustawienia → Ogólne.
 */
export function AzimuthScale({
  color,
  mapWidth,
}: {
  color: string;
  mapWidth: number;
}) {
  const { t } = useI18n();
  const visible = useAppearanceStore((s) => s.azimuthScaleVisible);
  const bearing = useMapRuntime((s) => s.bearing);

  if (!visible || mapWidth < 4) return null;

  // Azymut wskazywany przez górę ekranu = kierunek mapy (bearing) 0..360.
  const azimuth = ((bearing % 360) + 360) % 360;

  const ticks: Array<{ x: number; major: boolean; label?: string }> = [];
  const start = Math.ceil((azimuth - HALF_RANGE_DEG) / 5) * 5;
  const end = azimuth + HALF_RANGE_DEG;
  for (let d = start; d <= end; d += 5) {
    const x = CENTER_X + (d - azimuth) * PX_PER_DEGREE;
    const major = ((d % 10) + 10) % 10 === 0;
    ticks.push({
      x,
      major,
      label: major ? `${normalizeAzimuth(d)}°` : undefined,
    });
  }

  // Na wąskiej mapie (telefon) skala schodzi pod kartę HUD; na szerokiej
  // siedzi przy górnej krawędzi, na wysokości linii celownika.
  const top =
    mapWidth < 720
      ? 'calc(env(safe-area-inset-top, 0px) + 64px)'
      : 'calc(env(safe-area-inset-top, 0px) + 8px)';

  return (
    <div
      data-azimuth-scale
      data-azimuth={normalizeAzimuth(azimuth)}
      aria-label={t('crosshair.azimuthScale')}
      className="pointer-events-none absolute left-1/2 h-[46px] w-[260px] max-w-full -translate-x-1/2 select-none overflow-hidden"
      style={{ top }}
    >
      <div className="absolute left-1/2 top-0 h-[46px] w-[260px] -translate-x-1/2">
        <svg
          width={SCALE_WIDTH_PX}
          height={SCALE_HEIGHT_PX}
          viewBox={`0 0 ${SCALE_WIDTH_PX} ${SCALE_HEIGHT_PX}`}
          className="absolute inset-0 overflow-visible"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          {/* Linia bazowa skali */}
          <line
            x1={12}
            y1={BASELINE_Y}
            x2={SCALE_WIDTH_PX - 12}
            y2={BASELINE_Y}
            stroke={color}
            strokeWidth={1}
            opacity={0.8}
          />
          {/* Kreski włosowe co 5°, dłuższe co 10° */}
          {ticks.map((tick) => {
            const length = tick.major ? 9 : 5;
            return (
              <line
                key={tick.x}
                x1={tick.x}
                y1={BASELINE_Y}
                x2={tick.x}
                y2={BASELINE_Y - length}
                stroke={color}
                strokeWidth={1}
                opacity={tick.major ? 0.95 : 0.7}
              />
            );
          })}
          {/* Wskaźnik środka = pionowa linia celownika */}
          <line
            x1={CENTER_X}
            y1={BASELINE_Y + 2}
            x2={CENTER_X}
            y2={BASELINE_Y - 12}
            stroke={color}
            strokeWidth={1.5}
          />
        </svg>

        {/* Azymuty w stopniach — styl etykiet siatki mapy */}
        {ticks.map((tick) =>
          tick.label ? (
            <span
              key={tick.x}
              className="absolute top-0 whitespace-nowrap rounded-[2px] px-[3px] font-mono text-[10px] leading-[14px] tabular-nums"
              style={{
                left: tick.x,
                transform: 'translateX(-50%)',
                color,
                backgroundColor: 'rgba(10, 10, 10, 0.82)',
              }}
            >
              {tick.label}
            </span>
          ) : null
        )}
      </div>
    </div>
  );
}
