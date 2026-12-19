import { create } from 'zustand';
import { loadStored, saveStored } from '@/lib/persist';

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

export type FlightLeadColorId = 'dark' | 'gray' | 'light' | 'cyan';

/** Kolejność kolorów płaskiej linii wiodącej w locie (Ustawienia → Wygląd). */
export const FLIGHT_LEAD_COLOR_ORDER: FlightLeadColorId[] = [
  'dark',
  'gray',
  'light',
  'cyan',
];

export const FLIGHT_LEAD_COLOR_HEX: Record<FlightLeadColorId, string> = {
  dark: '#666666',
  gray: '#8c8c8c',
  light: '#ededed',
  cyan: '#67b8cc',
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

function isFlightLeadColor(value: unknown): value is FlightLeadColorId {
  return value === 'dark' || value === 'gray' || value === 'light' || value === 'cyan';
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
  flightLeadColor?: unknown;
  azimuthScaleVisible?: unknown;
  anchorAimToLocation?: unknown;
  lastSalvoFloating?: unknown;
  showSplash?: unknown;
  mapPerformanceMode?: unknown;
}

function loadInitial(): {
  crosshairColor: CrosshairColorId;
  rangeRingAlwaysVisible: boolean;
  projectileAnimation: boolean;
  dispersionConeVisible: boolean;
  rangeRingDimOutside: boolean;
  rangeRingDimPercent: number;
  flightLeadColor: FlightLeadColorId;
  azimuthScaleVisible: boolean;
  anchorAimToLocation: boolean;
  lastSalvoFloating: boolean;
  showSplash: boolean;
  mapPerformanceMode: boolean;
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
    flightLeadColor: isFlightLeadColor(stored?.flightLeadColor)
      ? stored.flightLeadColor
      : 'dark',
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
  /** Kolor płaskiej linii wiodącej w locie (po uderzeniu linia jest biała). */
  flightLeadColor: FlightLeadColorId;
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
  setCrosshairColor: (color: CrosshairColorId) => void;
  setRangeRingAlwaysVisible: (visible: boolean) => void;
  setProjectileAnimation: (enabled: boolean) => void;
  setDispersionConeVisible: (visible: boolean) => void;
  setRangeRingDimOutside: (enabled: boolean) => void;
  setRangeRingDimPercent: (percent: number) => void;
  setFlightLeadColor: (color: FlightLeadColorId) => void;
  setAzimuthScaleVisible: (visible: boolean) => void;
  setAnchorAimToLocation: (enabled: boolean) => void;
  setLastSalvoFloating: (enabled: boolean) => void;
  setShowSplash: (enabled: boolean) => void;
  setMapPerformanceMode: (enabled: boolean) => void;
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
    });
  },

  setFlightLeadColor: (flightLeadColor) => {
    if (!isFlightLeadColor(flightLeadColor)) return;
    set({ flightLeadColor });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
      rangeRingDimOutside: get().rangeRingDimOutside,
      rangeRingDimPercent: get().rangeRingDimPercent,
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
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
      flightLeadColor: get().flightLeadColor,
      azimuthScaleVisible: get().azimuthScaleVisible,
      anchorAimToLocation: get().anchorAimToLocation,
      lastSalvoFloating: get().lastSalvoFloating,
      showSplash: get().showSplash,
      mapPerformanceMode: get().mapPerformanceMode,
    });
  },
}));
