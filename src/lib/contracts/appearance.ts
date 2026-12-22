import { create } from 'zustand';
import { loadStored, saveStored } from '@/lib/persist';
import {
  DEFAULT_MAP_STYLE,
  isMapStyleId,
  type MapStyleId,
} from '@/lib/map/mapStyles';

export type { MapStyleId } from '@/lib/map/mapStyles';
export {
  MAP_STYLE_ORDER,
  MAP_STYLE_PRESETS,
} from '@/lib/map/mapStyles';

/** Kolory celownika do wyboru; czerwień jest zarezerwowana dla blokady celu. */
export type CrosshairColorId = 'black' | 'green' | 'white';

/** Kolejność kolorów celownika w Ustawieniach → Wygląd. */
export const CROSSHAIR_COLOR_ORDER: CrosshairColorId[] = [
  'black',
  'green',
  'white',
];

export const CROSSHAIR_COLOR_HEX: Record<CrosshairColorId, string> = {
  black: '#000000',
  green: '#3fb950',
  white: '#f2f2f2',
};

export const RANGE_DIM_PERCENT_MIN = 5;
export const RANGE_DIM_PERCENT_MAX = 50;
export const RANGE_DIM_PERCENT_STEP = 5;
export const RANGE_DIM_PERCENT_DEFAULT = 5;

export function clampRangeDimPercent(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return RANGE_DIM_PERCENT_DEFAULT;
  }
  const stepped =
    Math.round(value / RANGE_DIM_PERCENT_STEP) * RANGE_DIM_PERCENT_STEP;
  return Math.min(
    RANGE_DIM_PERCENT_MAX,
    Math.max(RANGE_DIM_PERCENT_MIN, stepped)
  );
}

const STORAGE_KEY = 'salva.appearance.v1';

function isCrosshairColor(value: unknown): value is CrosshairColorId {
  return value === 'black' || value === 'green' || value === 'white';
}

interface StoredAppearance {
  crosshairColor?: unknown;
  rangeRingAlwaysVisible?: unknown;
  projectileAnimation?: unknown;
  dispersionConeVisible?: unknown;
  rangeRingDimOutside?: unknown;
  rangeRingDimPercent?: unknown;
  azimuthScaleVisible?: unknown;
  anchorAimToLocation?: unknown;
  lastSalvoFloating?: unknown;
  showSplash?: unknown;
  mapPerformanceMode?: unknown;
  mapStyle?: unknown;
  rapidFireEnabled?: unknown;
  hideTargetArea?: unknown;
  azimuthMils?: unknown;
}

function loadInitial(): {
  crosshairColor: CrosshairColorId;
  rangeRingAlwaysVisible: boolean;
  projectileAnimation: boolean;
  dispersionConeVisible: boolean;
  rangeRingDimOutside: boolean;
  rangeRingDimPercent: number;
  azimuthScaleVisible: boolean;
  anchorAimToLocation: boolean;
  lastSalvoFloating: boolean;
  showSplash: boolean;
  mapPerformanceMode: boolean;
  mapStyle: MapStyleId;
  rapidFireEnabled: boolean;
  hideTargetArea: boolean;
  azimuthMils: boolean;
} {
  const stored = loadStored<StoredAppearance>(STORAGE_KEY, {});
  return {
    crosshairColor: isCrosshairColor(stored?.crosshairColor)
      ? stored.crosshairColor
      : 'black',
    rangeRingAlwaysVisible:
      typeof stored?.rangeRingAlwaysVisible === 'boolean'
        ? stored.rangeRingAlwaysVisible
        : true,
    projectileAnimation:
      typeof stored?.projectileAnimation === 'boolean'
        ? stored.projectileAnimation
        : true,
    dispersionConeVisible:
      typeof stored?.dispersionConeVisible === 'boolean'
        ? stored.dispersionConeVisible
        : true,
    rangeRingDimOutside:
      typeof stored?.rangeRingDimOutside === 'boolean'
        ? stored.rangeRingDimOutside
        : false,
    rangeRingDimPercent: clampRangeDimPercent(stored?.rangeRingDimPercent),
    azimuthScaleVisible:
      typeof stored?.azimuthScaleVisible === 'boolean'
        ? stored.azimuthScaleVisible
        : true,
    anchorAimToLocation:
      typeof stored?.anchorAimToLocation === 'boolean'
        ? stored.anchorAimToLocation
        : false,
    lastSalvoFloating:
      typeof stored?.lastSalvoFloating === 'boolean'
        ? stored.lastSalvoFloating
        : true,
    showSplash:
      typeof stored?.showSplash === 'boolean' ? stored.showSplash : true,
    mapPerformanceMode:
      typeof stored?.mapPerformanceMode === 'boolean'
        ? stored.mapPerformanceMode
        : false,
    mapStyle: isMapStyleId(stored?.mapStyle)
      ? stored.mapStyle
      : DEFAULT_MAP_STYLE,
    rapidFireEnabled:
      typeof stored?.rapidFireEnabled === 'boolean'
        ? stored.rapidFireEnabled
        : false,
    hideTargetArea:
      typeof stored?.hideTargetArea === 'boolean'
        ? stored.hideTargetArea
        : false,
    azimuthMils:
      typeof stored?.azimuthMils === 'boolean' ? stored.azimuthMils : false,
  };
}

interface AppearanceState {
  crosshairColor: CrosshairColorId;
  /** Stała widoczność pierścienia zasięgu na mapie (domyślnie włączona). */
  rangeRingAlwaysVisible: boolean;
  /** Animacja toru pocisku z odliczaniem do uderzenia (domyślnie włączona). */
  projectileAnimation: boolean;
  /** Widoczność linii stożka rozrzutu (domyślnie włączona). */
  dispersionConeVisible: boolean;
  /** Zaciemnienie mapy poza pierścieniem zasięgu (domyślnie wyłączone). */
  rangeRingDimOutside: boolean;
  /** Siła zaciemnienia w procentach (5–50, krok 5). */
  rangeRingDimPercent: number;
  /** Skala azymutu na pionowej linii celownika (domyślnie włączona). */
  azimuthScaleVisible: boolean;
  /** Celowanie 3D: mapa zakotwiczona i obracana w punkcie lokalizacji użytkownika. */
  anchorAimToLocation: boolean;
  /** Ostatni ostrzał jako pływające okno/nakładka po lewej stronie mapy (domyślnie włączone). */
  lastSalvoFloating: boolean;
  /** Splash screen z animacją rakiet przy uruchomieniu aplikacji (domyślnie włączony). */
  showSplash: boolean;
  /** Tryb oszczędny mapy (2D): bez terenu 3D, hillshade i DEM, ograniczony pixelRatio (domyślnie wyłączony). */
  mapPerformanceMode: boolean;
  /** Styl renderowania podkładu mapy (parametry rastera OSM; domyślnie „dark”). */
  mapStyle: MapStyleId;
  /** Szybkie strzały: pozwala na kilka pocisków w locie jednocześnie (domyślnie wyłączone). */
  rapidFireEnabled: boolean;
  /** Tymczasowa opcja: ukrywa strefę ostrzału i dezaktywuje wybrany cel (domyślnie wyłączona). */
  hideTargetArea: boolean;
  /** Azymuty w miliradianach NATO (6400) zamiast stopni. */
  azimuthMils: boolean;
  setCrosshairColor: (color: CrosshairColorId) => void;
  setRangeRingAlwaysVisible: (visible: boolean) => void;
  setProjectileAnimation: (enabled: boolean) => void;
  setDispersionConeVisible: (visible: boolean) => void;
  setRangeRingDimOutside: (enabled: boolean) => void;
  setRangeRingDimPercent: (percent: number) => void;
  setAzimuthScaleVisible: (visible: boolean) => void;
  setAnchorAimToLocation: (enabled: boolean) => void;
  setLastSalvoFloating: (enabled: boolean) => void;
  setShowSplash: (enabled: boolean) => void;
  setMapPerformanceMode: (enabled: boolean) => void;
  setMapStyle: (style: MapStyleId) => void;
  setRapidFireEnabled: (enabled: boolean) => void;
  setHideTargetArea: (enabled: boolean) => void;
  setAzimuthMils: (enabled: boolean) => void;
}

/**
 * Publiczny kontrakt preferencji wyglądu (zapis lokalny). Korzystają z niego
 * moduł ustawień (kategoria Wygląd i Ogólne) oraz shell i nakładka ostrzału.
 */
export const useAppearanceStore = create<AppearanceState>((set, get) => ({
  ...loadInitial(),

  setCrosshairColor: (crosshairColor) => {
    if (!isCrosshairColor(crosshairColor)) return;
    set({ crosshairColor });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setRangeRingAlwaysVisible: (rangeRingAlwaysVisible) => {
    set({ rangeRingAlwaysVisible: Boolean(rangeRingAlwaysVisible) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setProjectileAnimation: (projectileAnimation) => {
    set({ projectileAnimation: Boolean(projectileAnimation) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setDispersionConeVisible: (dispersionConeVisible) => {
    set({ dispersionConeVisible: Boolean(dispersionConeVisible) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setRangeRingDimOutside: (rangeRingDimOutside) => {
    set({ rangeRingDimOutside: Boolean(rangeRingDimOutside) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setRangeRingDimPercent: (rangeRingDimPercent) => {
    const next = clampRangeDimPercent(rangeRingDimPercent);
    set({ rangeRingDimPercent: next });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setAzimuthScaleVisible: (azimuthScaleVisible) => {
    set({ azimuthScaleVisible: Boolean(azimuthScaleVisible) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setAnchorAimToLocation: (anchorAimToLocation) => {
    set({ anchorAimToLocation: Boolean(anchorAimToLocation) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setLastSalvoFloating: (lastSalvoFloating) => {
    set({ lastSalvoFloating: Boolean(lastSalvoFloating) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setShowSplash: (showSplash) => {
    set({ showSplash: Boolean(showSplash) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setMapPerformanceMode: (mapPerformanceMode) => {
    set({ mapPerformanceMode: Boolean(mapPerformanceMode) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setMapStyle: (mapStyle) => {
    if (!isMapStyleId(mapStyle)) return;
    set({ mapStyle });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setRapidFireEnabled: (rapidFireEnabled) => {
    set({ rapidFireEnabled: Boolean(rapidFireEnabled) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setHideTargetArea: (hideTargetArea) => {
    set({ hideTargetArea: Boolean(hideTargetArea) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

  setAzimuthMils: (azimuthMils) => {
    set({ azimuthMils: Boolean(azimuthMils) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
      mapStyle: get().mapStyle,
      rapidFireEnabled: get().rapidFireEnabled,
      hideTargetArea: get().hideTargetArea,
      azimuthMils: get().azimuthMils,
    });
  },

}));
