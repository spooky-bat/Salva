import { useEffect } from 'react';
import { modules, railModules } from '@/modules/registry';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { useShellStore } from '@/lib/contracts/shell';
import { startGpsWatch } from '@/lib/location/gpsWatch';
import { LeftRail } from '@/components/LeftRail';
import { ModuleDrawer } from '@/components/ModuleDrawer';
import { CursorBanner } from '@/components/CursorBanner';
import { CursorLayer } from '@/components/CursorLayer';
import { RadialContextMenuHost } from '@/components/RadialContextMenu';
import { useCursorStore } from '@/lib/contracts/cursor';

export default function App() {
  const activeId = useShellStore((s) => s.drawerModuleId);
  const closeDrawer = useShellStore((s) => s.closeDrawer);
  const toggleDrawer = useShellStore((s) => s.toggleDrawer);
  const openDrawer = useShellStore((s) => s.openDrawer);
  const picking = useCursorStore(
    (s) => s.activeId !== null && !s.stayActive
  );
  const showRailSlots = useDevPrefsStore((s) => s.showRailSlots);

  // Nasłuch GPS działa niezależnie od modułu lokalizacji i jego UI.
  useEffect(() => startGpsWatch(), []);

  const stageModule = modules.find((m) => m.Stage);
  const Stage = stageModule?.Stage;
  const overlays = modules.filter((m) => m.MapOverlay);
  const huds = modules.filter((m) => m.Hud);
  const mapControls = modules.filter((m) => m.MapControls);
  const railExtras = modules
    .map((m) => m.RailExtra)
    .filter((Component): Component is NonNullable<typeof Component> =>
      Boolean(Component)
    );
  // Szuflada może należeć też do modułu ukrytego z paska (np. sesje pod logo S).
  const activeModule =
    modules.find((m) => m.id === activeId && m.Panel) ?? null;

  const activeIds = activeId ? [activeId] : [];

  const handleSelectModule = (id: string) => {
    const mod = railModules.find((m) => m.id === id);
    if (mod?.onRailSelect) {
      mod.onRailSelect();
      return;
    }
    toggleDrawer(id);
  };

  const handleCloseAll = () => {
    // Przycisk S zwija tylko szufladę — nie wychodzi z trybu Ostrzał.
    closeDrawer();
  };

  return (
    <div className="relative flex h-dvh w-screen overflow-hidden bg-[var(--canvas-bg)] text-[var(--text-primary)]">
      <LeftRail
        modules={railModules}
        activeIds={activeIds}
        showSlotIndices={showRailSlots}
        extras={railExtras}
        onSelect={handleSelectModule}
        onCloseAll={handleCloseAll}
        logoActive={activeId === 'sessions'}
        onSelectLogo={() => {
          if (activeId === 'sessions') closeDrawer();
          else openDrawer('sessions');
        }}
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

        <CursorLayer />
        <CursorBanner />

        {/* Menu kontekstowe (prawy przycisk na mapie/obiekcie lub podgląd dev) */}
        <RadialContextMenuHost />
      </main>
    </div>
  );
}
