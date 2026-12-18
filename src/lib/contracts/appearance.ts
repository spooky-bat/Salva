import { create } from 'zustand';
import { loadStored, saveStored } from '@/lib/persist';

export type CrosshairColorId = 'black' | 'red' | 'green' | 'white';

/** Kolejność kolorów celownika w Ustawieniach → Wygląd. */
export const CROSSHAIR_COLOR_ORDER: CrosshairColorId[] = [
  'black',
  'red',
  'green',
  'white',
];

export const CROSSHAIR_COLOR_HEX: Record<CrosshairColorId, string> = {
  black: '#000000',
  red: '#f87171',
  green: '#3fb950',
  white: '#f2f2f2',
};

const STORAGE_KEY = 'salva.appearance.v1';

function isCrosshairColor(value: unknown): value is CrosshairColorId {
  return (
    value === 'black' ||
    value === 'red' ||
    value === 'green' ||
    value === 'white'
  );
}

interface StoredAppearance {
  crosshairColor?: unknown;
  rangeRingAlwaysVisible?: unknown;
  projectileAnimation?: unknown;
  dispersionConeVisible?: unknown;
}

function loadInitial(): {
  crosshairColor: CrosshairColorId;
  rangeRingAlwaysVisible: boolean;
  projectileAnimation: boolean;
  dispersionConeVisible: boolean;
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
  setCrosshairColor: (color: CrosshairColorId) => void;
  setRangeRingAlwaysVisible: (visible: boolean) => void;
  setProjectileAnimation: (enabled: boolean) => void;
  setDispersionConeVisible: (visible: boolean) => void;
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
    });
  },

  setRangeRingAlwaysVisible: (rangeRingAlwaysVisible) => {
    set({ rangeRingAlwaysVisible: Boolean(rangeRingAlwaysVisible) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
    });
  },

  setProjectileAnimation: (projectileAnimation) => {
    set({ projectileAnimation: Boolean(projectileAnimation) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
    });
  },

  setDispersionConeVisible: (dispersionConeVisible) => {
    set({ dispersionConeVisible: Boolean(dispersionConeVisible) });
    saveStored(STORAGE_KEY, {
      crosshairColor: get().crosshairColor,
      rangeRingAlwaysVisible: get().rangeRingAlwaysVisible,
      projectileAnimation: get().projectileAnimation,
      dispersionConeVisible: get().dispersionConeVisible,
    });
  },
}));
