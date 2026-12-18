import { Send } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { UplinkPanel } from './UplinkPanel';

export const uplinkModule: SalvaModule = {
  id: 'uplink',
  titleKey: 'uplink.title',
  descriptionKey: 'uplink.description',
  icon: Send,
  order: 60,
  Panel: UplinkPanel,
};
