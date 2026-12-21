import { Flag } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { FireAreasPanel } from './FireAreasPanel';
import { FireAreasOverlay } from './FireAreasOverlay';
import { FireAreasMapControls } from './FireAreasMapControls';

export const fireAreasModule: SalvaModule = {
  id: 'fire-areas',
  titleKey: 'fireAreas.title',
  icon: Flag,
  order: 45,
  drawerLayout: 'two-column',
  drawerWidth: 'compact',
  Panel: FireAreasPanel,
  MapOverlay: FireAreasOverlay,
  MapControls: FireAreasMapControls,
};
