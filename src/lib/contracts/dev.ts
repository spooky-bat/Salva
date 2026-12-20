import { create } from 'zustand';

/**
 * Publiczny kontrakt opcji deweloperskich (tylko podgląd, stan ulotny —
 * nie zapisuje się między sesjami). Używany przez moduł ustawień, pasek boczny
 * i menu kontekstowe.
 */
interface DevPrefsState {
  /** Kody S01..SNN przy ikonach lewego paska modułów. */
  showRailSlots: boolean;
  /** Kody W1/W2 w menu kontekstowym. */
  showMenuSlots: boolean;
  /** Widoczność przycisku ręcznego ustawienia pozycji na mapie (obok GPS). */
  showManualLocationButton: boolean;
  setShowRailSlots: (show: boolean) => void;
  setShowMenuSlots: (show: boolean) => void;
  setShowManualLocationButton: (show: boolean) => void;
}

export const useDevPrefsStore = create<DevPrefsState>((set) => ({
  showRailSlots: false,
  showMenuSlots: false,
  showManualLocationButton: true,
  setShowRailSlots: (showRailSlots) => set({ showRailSlots }),
  setShowMenuSlots: (showMenuSlots) => set({ showMenuSlots }),
  setShowManualLocationButton: (showManualLocationButton) =>
    set({ showManualLocationButton }),
}));
