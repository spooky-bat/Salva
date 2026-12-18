import { useEffect } from 'react';
import { modules, railModules } from '@/modules/registry';
import { useMapRuntime } from '@/lib/map/runtime';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import { useShellStore } from '@/lib/contracts/shell';
import { startGpsWatch } from '@/lib/location/gpsWatch';
import { LeftRail } from '@/components/LeftRail';
import { ModuleDrawer } from '@/components/ModuleDrawer';
import { PickBanner } from '@/components/PickBanner';
import { CenterPickCrosshair } from '@/components/CenterPickCrosshair';
import { RadialContextMenuHost } from '@/components/RadialContextMenu';

export default function App() {
  const activeId = useShellStore((s) => s.drawerModuleId);
  const openDrawer = useShellStore((s) => s.openDrawer);
  const closeDrawer = useShellStore((s) => s.closeDrawer);
  const toggleDrawer = useShellStore((s) => s.toggleDrawer);
  const fireModeActive = useFireModeStore((s) => s.active);
  const picking = useMapRuntime(
    (s) => s.activePickId !== null && !s.activePickStayActive
  );
  const showRailSlots = useDevPrefsStore((s) => s.showRailSlots);

  // Nasłuch GPS działa niezależnie od modułu lokalizacji i jego UI.
  useEffect(() => startGpsWatch(), []);

  const stageModule = modules.find((m) => m.Stage);
  const Stage = stageModule?.Stage;
  const overlays = modules.filter((m) => m.MapOverlay);
  const huds = modules.filter((m) => m.Hud);
  const mapControls = modules.filter((m) => m.MapControls);
  const activeModule = railModules.find((m) => m.id === activeId) ?? null;

  // Ikona Ostrzał w pasku odzwierciedla tryb Ostrzał (niezależny od szuflady).
  const activeIds = [
    activeId,
    ...(fireModeActive ? ['ballistic'] : []),
  ].filter((id): id is string => Boolean(id));

  const handleSelectModule = (id: string) => {
    if (id === 'ballistic') {
      const fireOn = useFireModeStore.getState().active;
      const drawer = useShellStore.getState().drawerModuleId;
      if (fireOn && drawer === 'ballistic') {
        // Ponowne kliknięcie aktywnej ikony Ostrzał = wyjście z trybu.
        useFireModeStore.getState().exit();
        closeDrawer();
      } else {
        if (!fireOn) useFireModeStore.getState().enter();
        openDrawer('ballistic');
      }
      return;
    }
    // Inne moduły otwierają swoją szufladę; tryb Ostrzał trwa do ręcznego wyłączenia.
    toggleDrawer(id);
  };

  const handleCloseAll = () => {
    closeDrawer();
    if (useFireModeStore.getState().active) {
      useFireModeStore.getState().exit();
    }
  };

  return (
    <div className="relative flex h-dvh w-screen overflow-hidden bg-[var(--canvas-bg)] text-[var(--text-primary)]">
      <LeftRail
        modules={railModules}
        activeIds={activeIds}
        showSlotIndices={showRailSlots}
        onSelect={handleSelectModule}
        onCloseAll={handleCloseAll}
      />

      {activeModule && (
        <ModuleDrawer
          module={activeModule}
          hidden={picking}
          onClose={closeDrawer}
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

        {/* Sterowanie modułów na mapie (np. przyciski trybu Ostrzał) */}
        {mapControls.map((mod) => {
          const Controls = mod.MapControls;
          return Controls ? <Controls key={mod.id} /> : null;
        })}

        <CenterPickCrosshair />
        <PickBanner />

        {/* Menu kontekstowe (prawy przycisk na mapie/obiekcie lub podgląd dev) */}
        <RadialContextMenuHost />
      </main>
    </div>
  );
}
