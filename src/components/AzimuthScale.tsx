import {
  CROSSHAIR_COLOR_HEX,
  useAppearanceStore,
} from '@/lib/contracts/appearance';
import { useI18n } from '@/lib/i18n';
import { useMapRuntime } from '@/lib/map/runtime';
import { useCursorStore } from '@/lib/contracts/cursor';
import { degToNatoMils, normalizeNatoMils } from '@/lib/geo/azimuth';

/** Cyfry stopni na ciemnym chipie — kontrastowe, gdy celownik jest czarny. */
const BLACK_LABEL_COLOR = '#f2f2f2';

/** Szerokość widocznego okna skali (px). */
const SCALE_WIDTH_PX = 260;
/** Skala: piksele na stopień (co 10° = 50 px — miejsce na etykietę). */
const PX_PER_DEGREE = 5;
/** Połowa widocznego zakresu w stopniach (260 / 2 / 5 = 26°). */
const HALF_RANGE_DEG = SCALE_WIDTH_PX / 2 / PX_PER_DEGREE;
/** Miliradiany NATO: ten sam zakres kątowy co w stopniach. */
const PX_PER_MRAD = (PX_PER_DEGREE * 360) / 6400;
const HALF_RANGE_MRAD = (HALF_RANGE_DEG * 6400) / 360;
/** Wysokość skali (px): etykiety u góry, kreski i linia bazowa u dołu. */
const SCALE_HEIGHT_PX = 46;
const BASELINE_Y = 40;
const CENTER_X = SCALE_WIDTH_PX / 2;
const MINOR_TICK_PX = 5;
const MAJOR_TICK_PX = 9;
const LABEL_LINE_HEIGHT_PX = 14;
const LABEL_GAP_PX = 2;
/** Etykiety tuż nad najdłuższymi kreskami (bez pustej przerwy). */
const LABEL_TOP_PX =
  BASELINE_Y - MAJOR_TICK_PX - LABEL_LINE_HEIGHT_PX - LABEL_GAP_PX;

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
  const azimuthMils = useAppearanceStore((s) => s.azimuthMils);
  const bearing = useMapRuntime((s) => s.bearing);
  const azimuthOverrideDeg = useCursorStore((s) => s.azimuthOverrideDeg);

  if (!visible || mapWidth < 4) return null;

  // Domyślnie: azymut wskazywany przez górę ekranu = kierunek mapy (bearing).
  // W trybie rysowania azymutu obserwacji: bieżący azymut obserwator→celownik.
  const sourceAzimuth = azimuthOverrideDeg ?? bearing;
  const azimuth = ((sourceAzimuth % 360) + 360) % 360;
  const labelColor =
    color.toLowerCase() === CROSSHAIR_COLOR_HEX.black
      ? BLACK_LABEL_COLOR
      : color;

  const ticks: Array<{ x: number; major: boolean; label?: string }> = [];
  if (azimuthMils) {
    const azimuthMrad = degToNatoMils(azimuth);
    const startM = Math.ceil((azimuthMrad - HALF_RANGE_MRAD) / 25) * 25;
    const endM = azimuthMrad + HALF_RANGE_MRAD;
    for (let m = startM; m <= endM; m += 25) {
      const x = CENTER_X + (m - azimuthMrad) * PX_PER_MRAD;
      const major = ((m % 100) + 100) % 100 === 0;
      const labeled = major && ((m % 200) + 200) % 200 === 0;
      ticks.push({
        x,
        major,
        label: labeled ? String(normalizeNatoMils(m)) : undefined,
      });
    }
  } else {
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
  }

  // Skala jest obniżona względem górnej krawędzi (żeby nie nachodzić na
  // górne etykiety siatki); na wąskiej mapie (telefon) schodzi pod kartę HUD.
  const top =
    mapWidth < 720
      ? 'calc(env(safe-area-inset-top, 0px) + 72px)'
      : 'calc(env(safe-area-inset-top, 0px) + 22px)';

  return (
    <div
      data-azimuth-scale
      data-azimuth={normalizeAzimuth(azimuth)}
      data-azimuth-unit={azimuthMils ? 'mrad' : 'deg'}
      data-azimuth-source={
        azimuthOverrideDeg !== null ? 'observer' : 'map'
      }
      aria-label={t('crosshair.azimuthScale')}
      className="pointer-events-auto absolute left-1/2 z-20 h-[46px] w-[260px] max-w-full -translate-x-1/2 select-none overflow-hidden"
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
            const length = tick.major ? MAJOR_TICK_PX : MINOR_TICK_PX;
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
        </svg>

        {/* Azymuty w stopniach — styl etykiet siatki mapy; nad linią celownika */}
        {ticks.map((tick) =>
          tick.label ? (
            <span
              key={tick.x}
              className="absolute z-10 whitespace-nowrap rounded-[2px] px-[3px] font-mono text-[10px] leading-[14px] tabular-nums"
              style={{
                top: LABEL_TOP_PX,
                left: tick.x,
                transform: 'translateX(-50%)',
                color: labelColor,
                backgroundColor: 'rgba(10, 10, 10, 0.9)',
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
