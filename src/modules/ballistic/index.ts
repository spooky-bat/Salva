import { Crosshair } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { BallisticOverlay } from './BallisticOverlay';
import { BallisticPanel } from './BallisticPanel';
import { BallisticMapControls } from './BallisticMapControls';

export const ballisticModule: SalvaModule = {
  id: 'ballistic',
  titleKey: 'ballistic.title',
  icon: Crosshair,
  order: 15,
  Panel: BallisticPanel,
  MapOverlay: BallisticOverlay,
  MapControls: BallisticMapControls,
};
