import { Eye } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { ObserversPanel } from './ObserversPanel';
import { ObserversOverlay } from './ObserversOverlay';
import { ObserversMapControls } from './ObserversMapControls';

export const observersModule: SalvaModule = {
  id: 'observers',
  titleKey: 'observers.title',
  icon: Eye,
  order: 45,
  Panel: ObserversPanel,
  MapOverlay: ObserversOverlay,
  MapControls: ObserversMapControls,
};
