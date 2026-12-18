import { useEffect, useState } from 'react';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  CROSSHAIR_COLOR_HEX,
  useAppearanceStore,
} from '@/lib/contracts/appearance';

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

function useViewportSize() {
  const [size, setSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 800,
    h: typeof window !== 'undefined' ? window.innerHeight : 600,
  }));
  useEffect(() => {
    const onResize = () =>
      setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}

/**
 * Statyczny celownik w środku widoku mapy — pokazywany wyłącznie w trybie
 * wskazywania `center` (mapę przesuwa się pod celownikiem).
 * Linie wiodące do krawędzi mapy są włosowe (1 px) i mają przerwę na środkowy
 * kwadracik. Krzyżyk ma 45 × 45 px, ramiona 5 px i pusty kwadracik 5 × 5 px.
 * Wszystkie pozycje są liczone w pełnych pikselach (bez połówek) na podstawie
 * rozmiaru okna. Kolor pochodzi z kontraktu wyglądu (Ustawienia → Wygląd).
 */
export function CenterPickCrosshair() {
  const active = useMapRuntime((s) => s.activePickMode === 'center');
  const crosshairColor = useAppearanceStore((s) => s.crosshairColor);
  const color = CROSSHAIR_COLOR_HEX[crosshairColor] ?? '#000000';
  const { w, h } = useViewportSize();

  if (!active) return null;

  // Lewy/górny piksel włosowej linii (1 px) dokładnie w środku okna.
  const cx = Math.floor((w - 1) / 2);
  const cy = Math.floor((h - 1) / 2);

  // Krzyżyk (45 px, nieparzysty) wyrównany do tego samego środkowego piksela.
  const half = (CROSS_SIZE_PX - 1) / 2; // 22
  const boxLeft = cx - half;
  const boxTop = cy - half;
  // Położenie ramienia w poprzek osi: (45 − 5) / 2 = 20 (pełny piksel).
  const armOffset = (CROSS_SIZE_PX - CROSS_STROKE_PX) / 2;

  // Przerwa na środkowy kwadracik 5 × 5 px (pełne piksele).
  const gapLeft = boxLeft + CROSS_ARM_PX; // cx - 2
  const gapRight = gapLeft + CENTER_GAP_PX; // cx + 3
  const gapTop = boxTop + CROSS_ARM_PX;
  const gapBottom = gapTop + CENTER_GAP_PX;

  return (
    <div
      aria-hidden="true"
      data-shell="center-pick-crosshair"
      data-crosshair-color={crosshairColor}
      className="pointer-events-none fixed inset-0 z-[15] overflow-hidden"
    >
      {/* Włosowe linie wiodące do krawędzi mapy (1 px), z przerwą na środkowy kwadracik */}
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
    </div>
  );
}
