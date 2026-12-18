import { useMapRuntime } from '@/lib/map/runtime';

/**
 * Statyczny celownik w środku widoku mapy — pokazywany wyłącznie w trybie
 * wskazywania `center` (mapę przesuwa się pod celownikiem).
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
      {/* Linia pozioma od krawędzi do krawędzi mapy */}
      <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-[var(--status-clear)]/80 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]" />
      {/* Linia pionowa od krawędzi do krawędzi mapy */}
      <div className="absolute bottom-0 left-1/2 top-0 w-px -translate-x-1/2 bg-[var(--status-clear)]/80 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]" />
      {/* Pierścień celownika dokładnie w środku widoku */}
      <div className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--status-clear)] bg-[var(--canvas-bg)]/20 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]" />
      <div className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--status-clear)]" />
    </div>
  );
}
