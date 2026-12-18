import { useMapRuntime } from '@/lib/map/runtime';

/** Pusty kwadracik w środku celownika (px). */
const CENTER_GAP_PX = 4;
/** Grubość ramion krzyżyka (px) — 2 px pogrubione o 50%. */
const CROSS_STROKE_PX = 3;
/** Połowa całkowitej szerokości krzyżyka (px) — 32 × 32 px jak dawny pierścień. */
const CROSS_HALF_PX = 16;
/** Długość jednego ramienia krzyżyka (px). */
const CROSS_ARM_PX = CROSS_HALF_PX - CENTER_GAP_PX / 2;

/**
 * Statyczny celownik w środku widoku mapy — pokazywany wyłącznie w trybie
 * wskazywania `center` (mapę przesuwa się pod celownikiem).
 * Linie wiodące do krawędzi mapy są włosowe (1 px, czarne). W środku jest
 * krzyżyk 32 × 32 px o ramionach 3 px z pustym kwadracikiem 4 × 4 px.
 */
export function CenterPickCrosshair() {
  const active = useMapRuntime((s) => s.activePickMode === 'center');
  if (!active) return null;

  const gapOffset = `calc(50% + ${CENTER_GAP_PX / 2}px)`;

  return (
    <div
      aria-hidden="true"
      data-shell="center-pick-crosshair"
      className="pointer-events-none fixed inset-0 z-[15] overflow-hidden"
    >
      {/* Włosowe linie wiodące do krawędzi mapy (1 px, czarne), z przerwą na środkowy kwadracik */}
      <div
        className="absolute top-1/2 h-px -translate-y-1/2 bg-black"
        style={{ left: 0, right: gapOffset }}
      />
      <div
        className="absolute top-1/2 h-px -translate-y-1/2 bg-black"
        style={{ left: gapOffset, right: 0 }}
      />
      <div
        className="absolute left-1/2 w-px -translate-x-1/2 bg-black"
        style={{ top: 0, bottom: gapOffset }}
      />
      <div
        className="absolute left-1/2 w-px -translate-x-1/2 bg-black"
        style={{ top: gapOffset, bottom: 0 }}
      />

      {/* Krzyżyk 32 × 32 px: ramiona 3 px (o 50% grubsze niż 2 px), pusty kwadracik 4 × 4 px */}
      <div
        data-crosshair-center
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ width: CROSS_HALF_PX * 2, height: CROSS_HALF_PX * 2 }}
      >
        <div
          className="absolute left-0 top-1/2 -translate-y-1/2 bg-black"
          style={{ height: CROSS_STROKE_PX, width: CROSS_ARM_PX }}
        />
        <div
          className="absolute right-0 top-1/2 -translate-y-1/2 bg-black"
          style={{ height: CROSS_STROKE_PX, width: CROSS_ARM_PX }}
        />
        <div
          className="absolute left-1/2 top-0 -translate-x-1/2 bg-black"
          style={{ width: CROSS_STROKE_PX, height: CROSS_ARM_PX }}
        />
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 bg-black"
          style={{ width: CROSS_STROKE_PX, height: CROSS_ARM_PX }}
        />
      </div>
    </div>
  );
}
