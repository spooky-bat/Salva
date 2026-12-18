import { Wrench } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { DevPreviewOverlay } from './DevPreviewOverlay';

export const devModule: SalvaModule = {
  id: 'dev',
  titleKey: 'dev.title',
  icon: Wrench,
  order: 95,
  rail: false,
  RootOverlay: DevPreviewOverlay,
};
