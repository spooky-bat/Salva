import { LocateFixed } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { LocationOverlay } from './LocationOverlay';
import { LocationPanel } from './LocationPanel';

export const locationModule: SalvaModule = {
  id: 'location',
  titleKey: 'location.title',
  descriptionKey: 'location.description',
  icon: LocateFixed,
  order: 20,
  Panel: LocationPanel,
  MapOverlay: LocationOverlay,
};
