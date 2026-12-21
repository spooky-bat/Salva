import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocationStore } from '@/lib/contracts/location';
import { setMapAnchor } from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';
import { useCursorStore } from '@/lib/contracts/cursor';
import {
  CROSSHAIR_COLOR_HEX,
  useAppearanceStore,
} from '@/lib/contracts/appearance';
import { AzimuthScale } from './AzimuthScale';

/** Pusty kwadracik w środku celownika (px). */
const CENTER_GAP_PX = 5;
/** Grubość ramion krzyżyka (px). */
const CROSS_STROKE_PX = 5;
/**
 * Całkowity rozmiar krzyżyka (px) — nieparzysty, żeby przy 5-pikselowej luce
 * i 5-pikselowych ramionach wszystkie krawędzie wypadały na pełnych pikselach:
 * 20 + 5 + 20 = 45.
 */
const CROSS_SIZE_PX = 45;
/** Długość jednego ramienia krzyżyka (px). */
const CROSS_ARM_PX = (CROSS_SIZE_PX - CENTER_GAP_PX) / 2;
/** Kolor celownika poza obszarem zasięgu / przy odrzuconej walidacji. */
const OUT_OF_RANGE_COLOR = '#f87171';
/**
 * Celowanie 3D: lokalizacja użytkownika leży na dolnej części pionowej osi
 * celownika — 20% wysokości mapy pod środkiem ekranu.
 */
const AIM_ANCHOR_BELOW_CENTER_RATIO = 0.2;

/**
 * Warstwa kursora aplikacji. Kursor jest ZAWSZE widoczny na mapie (także bez
 * aktywnej sesji wyboru) — jest podstawowym wskaźnikiem środka widoku.
 * Kształt (obecnie krzyż z liniami wiodącymi) można podmienić w tym miejscu,
 * niezależnie od kontraktu `lib/contracts/cursor.ts` i modułów.
 */
export function CursorLayer() {
  const cursorActive = useCursorStore((s) => s.activeId !== null);
  const cursorStayActive = useCursorStore((s) => s.stayActive);
  const cursorValid = useCursorStore((s) => s.valid);
  const rejectTick = useCursorStore((s) => s.rejectTick);
  const anchorPickActive = cursorActive && cursorStayActive;
  const valid = cursorActive ? cursorValid : true;
  const mapReady = useMapRuntime((s) => s.ready);
  const crosshairColor = useAppearanceStore((s) => s.crosshairColor);
  const anchorAimToLocation = useAppearanceStore(
    (s) => s.anchorAimToLocation
  );
  const anchorOverride = useCursorStore((s) => s.anchorOverride);
  const position = useLocationStore((s) => s.position);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Celowanie 3D: domyślnie mapa zakotwiczona w lokalizacji użytkownika
  // (Ostrzał); moduł może chwilowo nadpisać kotwicę (np. celowanie z obserwatora).
  const locationAnchor =
    mapReady && anchorPickActive && anchorAimToLocation && position
      ? {
          lat: position.lat,
          lon: position.lon,
          offsetYRatio: AIM_ANCHOR_BELOW_CENTER_RATIO,
        }
      : null;
  const activeAnchor = locationAnchor ?? anchorOverride;
  const anchorLat = activeAnchor?.lat;
  const anchorLon = activeAnchor?.lon;
  const anchorOffset = activeAnchor?.offsetYRatio;
  useEffect(() => {
    if (
      !mapReady ||
      anchorLat === undefined ||
      anchorLon === undefined
    ) {
      setMapAnchor(null);
      return;
    }
    setMapAnchor({
      lat: anchorLat,
      lon: anchorLon,
      offsetYRatio: anchorOffset,
    });
  }, [mapReady, anchorLat, anchorLon, anchorOffset]);

  // Zdjęcie kotwicy przy demontażu komponentu.
  useEffect(() => () => setMapAnchor(null), []);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const ready = w >= 4 && h >= 4;
  const normalColor = CROSSHAIR_COLOR_HEX[crosshairColor] ?? '#000000';
  const color = valid ? normalColor : OUT_OF_RANGE_COLOR;

  // Lewy/górny piksel włosowej linii (1 px) dokładnie w środku obszaru mapy.
  const cx = ready ? Math.floor((w - 1) / 2) : 0;
  const cy = ready ? Math.floor((h - 1) / 2) : 0;

  // Krzyżyk (45 px, nieparzysty) wyrównany do tego samego środkowego piksela.
  const half = (CROSS_SIZE_PX - 1) / 2; // 22
  const boxLeft = cx - half;
  const boxTop = cy - half;
  const armOffset = (CROSS_SIZE_PX - CROSS_STROKE_PX) / 2;

  // Przerwa na środkowy kwadracik 5 × 5 px (pełne piksele).
  const gapLeft = boxLeft + CROSS_ARM_PX; // cx - 2
  const gapRight = gapLeft + CENTER_GAP_PX; // cx + 3
  const gapTop = boxTop + CROSS_ARM_PX;
  const gapBottom = gapTop + CENTER_GAP_PX;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-shell="cursor"
      data-cursor-shape="crosshair"
      data-crosshair-color={crosshairColor}
      data-crosshair-valid={valid ? 'true' : 'false'}
      className="pointer-events-none absolute inset-0 z-[25] overflow-hidden"
    >
      {ready && (
        <div
          key={rejectTick}
          className={`absolute inset-0${
            cursorActive && !valid && rejectTick > 0
              ? ' salva-crosshair-reject'
              : ''
          }`}
        >
          {/* Włosowe linie wiodące do krawędzi mapy (1 px), z przerwą na środek */}
          <div
            style={{ left: 0, top: cy, width: gapLeft, height: 1, backgroundColor: color }}
            className="absolute"
          />
          <div
            style={{ left: gapRight, top: cy, width: w - gapRight, height: 1, backgroundColor: color }}
            className="absolute"
          />
          <div
            style={{ left: cx, top: 0, width: 1, height: gapTop, backgroundColor: color }}
            className="absolute"
          />
          <div
            style={{ left: cx, top: gapBottom, width: 1, height: h - gapBottom, backgroundColor: color }}
            className="absolute"
          />

          {/* Krzyżyk 45 × 45 px: ramiona 20 × 5 px, pusty kwadracik 5 × 5 px */}
          <div
            data-crosshair-center
            className="absolute"
            style={{
              left: boxLeft,
              top: boxTop,
              width: CROSS_SIZE_PX,
              height: CROSS_SIZE_PX,
            }}
          >
            <div
              className="absolute"
              style={{
                left: 0,
                top: armOffset,
                width: CROSS_ARM_PX,
                height: CROSS_STROKE_PX,
                backgroundColor: color,
              }}
            />
            <div
              className="absolute"
              style={{
                left: gapRight - boxLeft,
                top: armOffset,
                width: CROSS_ARM_PX,
                height: CROSS_STROKE_PX,
                backgroundColor: color,
              }}
            />
            <div
              className="absolute"
              style={{
                left: armOffset,
                top: 0,
                width: CROSS_STROKE_PX,
                height: CROSS_ARM_PX,
                backgroundColor: color,
              }}
            />
            <div
              className="absolute"
              style={{
                left: armOffset,
                top: gapBottom - boxTop,
                width: CROSS_STROKE_PX,
                height: CROSS_ARM_PX,
                backgroundColor: color,
              }}
            />
          </div>

          {/* Poza zasięgiem / odrzucona walidacja: czerwony trójkąt obok krzyżyka */}
          {cursorActive && !valid && (
            <svg
              data-crosshair-warning
              viewBox="0 0 24 22"
              style={{
                position: 'absolute',
                left: boxLeft + CROSS_SIZE_PX + 8,
                top: cy - 11,
                width: 24,
                height: 22,
              }}
            >
              <path
                d="M12 1.6 L22.6 20.2 H1.4 Z"
                fill={OUT_OF_RANGE_COLOR}
                stroke="#0a0a0a"
                strokeWidth={1.5}
                strokeLinejoin="round"
              />
              <rect x={11} y={7.4} width={2} height={6.4} rx={1} fill="#0a0a0a" />
              <circle cx={12} cy={16.8} r={1.2} fill="#0a0a0a" />
            </svg>
          )}
        </div>
      )}

      {/* Skala azymutu nad liniami celownika (rysowana po nich, własna warstwa) */}
      {ready && <AzimuthScale color={color} mapWidth={w} />}
    </div>
  );
}
