import type { SalvaModule } from '@/lib/modules/types';
import { mapCoreModule } from './map-core';
import { gridsModule } from './grids';
import { locationModule } from './location';
import { toolsModule } from './tools';
import { drawModule } from './draw';
import { ballisticModule } from './ballistic';
import { uplinkModule } from './uplink';
import { settingsModule } from './settings';
import { devModule } from './dev';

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
  uplinkModule,
  settingsModule,
  devModule,
].sort((a, b) => a.order - b.order);

export const railModules: SalvaModule[] = modules.filter(
  (m) => m.Panel && m.rail !== false
);
