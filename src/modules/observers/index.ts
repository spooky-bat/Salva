import { Eye } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { ObserversPanel } from './ObserversPanel';
import { ObserversOverlay } from './ObserversOverlay';

export const observersModule: SalvaModule = {
  id: 'observers',
  titleKey: 'observers.title',
  icon: Eye,
  order: 45,
  Panel: ObserversPanel,
  MapOverlay: ObserversOverlay,
};
