import { Grid3X3 } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { GridOverlay } from './GridOverlay';
import { GridHud } from './GridHud';

export const gridsModule: SalvaModule = {
  id: 'grids',
  titleKey: 'grids.title',
  descriptionKey: 'grids.description',
  icon: Grid3X3,
  order: 10,
  rail: false,
  MapOverlay: GridOverlay,
  Hud: GridHud,
};
