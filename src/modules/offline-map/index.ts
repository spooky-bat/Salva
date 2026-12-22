import { Map as MapIcon } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { OfflineMapOverlay } from './OfflineMapOverlay';
import { OfflineMapSettingsCategory } from './OfflineMapSettingsCategory';

export { OfflineMapSettingsCategory } from './OfflineMapSettingsCategory';

/**
 * Moduł „Mapa offline": ukryty z paska bocznego (`rail: false`), jego UI jest
 * kategorią w Ustawieniach. Cała logika zapisu kafelków żyje w tym module;
 * mapa i reszta aplikacji znają tylko kontrakt `lib/contracts/offlineMap`.
 */
export const offlineMapModule: SalvaModule = {
  id: 'offline-map',
  titleKey: 'offlineMap.title',
  descriptionKey: 'offlineMap.description',
  icon: MapIcon,
  order: 75,
  rail: false,
  Panel: OfflineMapSettingsCategory,
  MapOverlay: OfflineMapOverlay,
};
