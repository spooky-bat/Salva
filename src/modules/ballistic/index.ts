import { Crosshair } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import { useShellStore } from '@/lib/contracts/shell';
import { BallisticOverlay } from './BallisticOverlay';
import { BallisticMenuPanel } from './BallisticMenuPanel';
import { BallisticMapControls } from './BallisticMapControls';
import { LastSalvoOverlay } from './LastSalvoOverlay';
import { LastSalvoRailButton } from './LastSalvoRailButton';

/** Ikona Ostrzał odzwierciedla trwały tryb Ostrzał (niezależny od szuflady). */
function useBallisticRailActive(): boolean {
  return useFireModeStore((s) => s.active);
}

/**
 * Kliknięcie ikony Ostrzał: w aktywnym trybie tylko otwiera/zwija panel
 * (nigdy nie wychodzi z trybu); po wyjściu X-em włącza tryb i otwiera panel.
 */
function handleBallisticRailSelect(): void {
  const fire = useFireModeStore.getState();
  const shell = useShellStore.getState();
  if (fire.active) {
    shell.toggleDrawer('ballistic');
  } else {
    fire.enter();
    shell.openDrawer('ballistic');
  }
}

export const ballisticModule: SalvaModule = {
  id: 'ballistic',
  titleKey: 'ballistic.title',
  icon: Crosshair,
  order: 15,
  useRailActive: useBallisticRailActive,
  onRailSelect: handleBallisticRailSelect,
  drawerLayout: 'two-column',
  drawerWidth: 'compact',
  Panel: BallisticMenuPanel,
  MapOverlay: BallisticOverlay,
  Hud: LastSalvoOverlay,
  RailExtra: LastSalvoRailButton,
  MapControls: BallisticMapControls,
};
