import type { SalvaModule } from '@/lib/modules/types';
import { useHiddenModulesStore } from '@/lib/contracts/hiddenModules';
import { useAppearanceSectionsStore } from '@/lib/contracts/appearanceSections';
import { mapCoreModule } from './map-core';
import { gridsModule } from './grids';
import { locationModule } from './location';
import { toolsModule } from './tools';
import { drawModule } from './draw';
import { hitsModule } from './hits';
import { fireAreasModule } from './fire-areas';
import { observersModule } from './observers';
import { offlineMapModule } from './offline-map';
import { sessionsModule } from './sessions';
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
  fireAreasModule,
  observersModule,
  offlineMapModule,
  sessionsModule,
  hitsModule,
  settingsModule,
].sort((a, b) => a.order - b.order);

export const railModules: SalvaModule[] = modules.filter(
  (m) => m.Panel && m.rail !== false
);

/**
 * Moduły wyłączone z menu (mają panel, ale `rail: false`) — publikowane przez
 * kontrakt `lib/contracts/hiddenModules` (lista w Ustawienia → Moduły),
 * żeby moduł ustawień nie importował rejestru (brak cyklu importów).
 */
useHiddenModulesStore.getState().setItems(
  modules
    .filter((m) => m.Panel && m.rail === false && !m.hideInModulesList)
    .map((m) => ({
      id: m.id,
      titleKey: m.titleKey,
      descriptionKey: m.descriptionKey,
      icon: m.icon,
    }))
);

/** Sekcje Ustawień → Wygląd pochodzą wyłącznie z aktywnych modułów. */
useAppearanceSectionsStore.getState().setSections(
  modules
    .filter((m) => m.AppearanceSection)
    .map((m) => ({
      id: m.id,
      order: m.order,
      Component: m.AppearanceSection as NonNullable<
        SalvaModule['AppearanceSection']
      >,
    }))
);
