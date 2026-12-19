import { ClipboardList } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { HitsPanel } from './HitsPanel';

export const hitsModule: SalvaModule = {
  id: 'hits',
  titleKey: 'hits.title',
  icon: ClipboardList,
  order: 50,
  Panel: HitsPanel,
};
