import { LocateFixed } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { LocationOverlay } from './LocationOverlay';
import { LocationMapControls } from './LocationMapControls';

export const locationModule: SalvaModule = {
  id: 'location',
  titleKey: 'location.title',
  icon: LocateFixed,
  order: 20,
  rail: false,
  MapOverlay: LocationOverlay,
  MapControls: LocationMapControls,
};
