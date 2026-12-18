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

function loadInitialColor(): CrosshairColorId {
  const stored = loadStored<{ crosshairColor?: unknown }>(STORAGE_KEY, {});
  return isCrosshairColor(stored?.crosshairColor)
    ? stored.crosshairColor
    : 'black';
}

interface AppearanceState {
  crosshairColor: CrosshairColorId;
  setCrosshairColor: (color: CrosshairColorId) => void;
}

/**
 * Publiczny kontrakt preferencji wyglądu (zapis lokalny). Korzystają z niego
 * moduł ustawień (kategoria Wygląd) i shell (celownik wskazywania).
 */
export const useAppearanceStore = create<AppearanceState>((set) => ({
  crosshairColor: loadInitialColor(),

  setCrosshairColor: (crosshairColor) => {
    if (!isCrosshairColor(crosshairColor)) return;
    saveStored(STORAGE_KEY, { crosshairColor });
    set({ crosshairColor });
  },
}));
