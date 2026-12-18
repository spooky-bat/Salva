import { Settings } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { SettingsPanel } from './SettingsPanel';

export const settingsModule: SalvaModule = {
  id: 'settings',
  titleKey: 'settings.title',
  icon: Settings,
  order: 90,
  drawerLayout: 'two-column',
  Panel: SettingsPanel,
};
