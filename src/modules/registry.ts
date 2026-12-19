import type { SalvaModule } from '@/lib/modules/types';
import { mapCoreModule } from './map-core';
import { gridsModule } from './grids';
import { locationModule } from './location';
import { toolsModule } from './tools';
import { drawModule } from './draw';
import { hitsModule } from './hits';
import { ballisticModule } from './ballistic';
import { settingsModule } from './settings';

/**
 * Jedyny punkt rejestracji modułów. Dodanie/odjęcie modułu = zmiana tej listy,
 * bez dotykania shella ani innych modułów.
 */
export const modules: SalvaModule[] = [
  mapCoreModule,
  gridsModule,
  locationModule,
  ballisticModule,
  toolsModule,
  drawModule,
  hitsModule,
  settingsModule,
].sort((a, b) => a.order - b.order);

export const railModules: SalvaModule[] = modules.filter(
  (m) => m.Panel && m.rail !== false
);

/** Moduły wyłączone z menu (mają panel, ale `rail: false`) — lista w Ustawienia → Moduły. */
export const hiddenModules: SalvaModule[] = modules.filter(
  (m) => m.Panel && m.rail === false
);
