import { Map as MapIcon } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { MapStage } from './MapStage';

export const mapCoreModule: SalvaModule = {
  id: 'map-core',
  titleKey: 'map.title',
  descriptionKey: 'map.description',
  icon: MapIcon,
  order: 0,
  rail: false,
  Stage: MapStage,
};
