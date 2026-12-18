import { Crosshair } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { BallisticOverlay } from './BallisticOverlay';
import { BallisticPanel } from './BallisticPanel';

export const ballisticModule: SalvaModule = {
  id: 'ballistic',
  titleKey: 'ballistic.title',
  descriptionKey: 'ballistic.description',
  icon: Crosshair,
  order: 15,
  Panel: BallisticPanel,
  MapOverlay: BallisticOverlay,
};
