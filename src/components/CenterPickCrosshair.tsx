import { useMapRuntime } from '@/lib/map/runtime';

/**
 * Statyczny celownik w środku widoku mapy — pokazywany wyłącznie w trybie
 * wskazywania `center` (mapę przesuwa się pod celownikiem).
 * Linie wiodące do krawędzi mapy są włosowe (1 px, czarne), a w środku jest
 * sam krzyżyk wielkości 32 px (jak wcześniejszy pierścień).
 */
export function CenterPickCrosshair() {
  const active = useMapRuntime((s) => s.activePickMode === 'center');
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      data-shell="center-pick-crosshair"
      className="pointer-events-none fixed inset-0 z-[15] overflow-hidden"
    >
      {/* Włosowe linie od krawędzi mapy do środka (1 px, czarne) */}
      <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-black" />
      <div className="absolute bottom-0 left-1/2 top-0 w-px -translate-x-1/2 bg-black" />
      {/* Krzyżyk w środku — 32 × 32 px (wielkość dotychczasowego koła) */}
      <div className="absolute left-1/2 top-1/2 h-[2px] w-8 -translate-x-1/2 -translate-y-1/2 bg-black" />
      <div className="absolute left-1/2 top-1/2 h-8 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-black" />
    </div>
  );
}
