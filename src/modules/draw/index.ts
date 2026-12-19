import { Layers } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { DrawOverlay } from './DrawOverlay';
import { DrawPanel } from './DrawPanel';

export const drawModule: SalvaModule = {
  id: 'draw',
  titleKey: 'draw.title',
  descriptionKey: 'draw.description',
  icon: Layers,
  order: 40,
  rail: false,
  Panel: DrawPanel,
  MapOverlay: DrawOverlay,
};
