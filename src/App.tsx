import { useEffect, useState } from 'react';
import { modules, railModules } from '@/modules/registry';
import { useMapRuntime } from '@/lib/map/runtime';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { startGpsWatch } from '@/lib/location/gpsWatch';
import { LeftRail } from '@/components/LeftRail';
import { ModuleDrawer } from '@/components/ModuleDrawer';
import { PickBanner } from '@/components/PickBanner';
import { CenterPickCrosshair } from '@/components/CenterPickCrosshair';
import { RadialContextMenuHost } from '@/components/RadialContextMenu';

export default function App() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const picking = useMapRuntime((s) => s.activePickId !== null);
  const showRailSlots = useDevPrefsStore((s) => s.showRailSlots);

  // Nasłuch GPS działa niezależnie od modułu lokalizacji i jego UI.
  useEffect(() => startGpsWatch(), []);

  const stageModule = modules.find((m) => m.Stage);
  const Stage = stageModule?.Stage;
  const overlays = modules.filter((m) => m.MapOverlay);
  const huds = modules.filter((m) => m.Hud);
  const activeModule = railModules.find((m) => m.id === activeId) ?? null;

  return (
    <div className="relative flex h-dvh w-screen overflow-hidden bg-[var(--canvas-bg)] text-[var(--text-primary)]">
      <LeftRail
        modules={railModules}
        activeId={activeModule?.id ?? null}
        showSlotIndices={showRailSlots}
        onSelect={(id) =>
          setActiveId((prev) => (prev === id ? null : id))
        }
        onCloseAll={() => setActiveId(null)}
      />

      {activeModule && (
        <ModuleDrawer
          module={activeModule}
          hidden={picking}
          onClose={() => setActiveId(null)}
        />
      )}

      {/* Obszar mapy — zwęża się, gdy otwarta jest szuflada lub pasek boczny */}
      <main className="relative min-w-0 flex-1 overflow-hidden">
        {Stage && <Stage />}

        {/* Nakładki mapowe modułów (rysują wyłącznie wewnątrz MapLibre) */}
        <div className="pointer-events-none absolute inset-0 z-10">
          {overlays.map((mod) => {
            const Overlay = mod.MapOverlay;
            return Overlay ? <Overlay key={mod.id} /> : null;
          })}
        </div>

        {/* HUDy modułów */}
        {huds.map((mod) => {
          const Hud = mod.Hud;
          return Hud ? <Hud key={mod.id} /> : null;
        })}

        <CenterPickCrosshair />
        <PickBanner />

        {/* Menu kontekstowe (prawy przycisk na mapie/obiekcie lub podgląd dev) */}
        <RadialContextMenuHost />
      </main>
    </div>
  );
}
