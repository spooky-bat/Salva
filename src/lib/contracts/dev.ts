import { create } from 'zustand';

/**
 * Publiczny kontrakt opcji deweloperskich (tylko podgląd, stan ulotny —
 * nie zapisuje się między sesjami). Używany przez moduł ustawień, pasek boczny
 * i menu kontekstowe.
 */
export type ContextMenuVersion = 'v1' | 'v2' | 'v3';

interface DevPrefsState {
  /** Kody S01..SNN przy ikonach lewego paska modułów. */
  showRailSlots: boolean;
  /** Kody W1/W2 w menu kontekstowym. */
  showMenuSlots: boolean;
  /**
   * Wersja menu kontekstowego: v1 (pierścieniowe w punkcie kliknięcia),
   * v2 (płaskie kafelki na krzyżu) lub v3 (pierścieniowe na krzyżu).
   */
  contextMenuVersion: ContextMenuVersion;
  /** Widoczność przycisku ręcznego ustawienia pozycji na mapie (obok GPS). */
  showManualLocationButton: boolean;
  setShowRailSlots: (show: boolean) => void;
  setShowMenuSlots: (show: boolean) => void;
  setContextMenuVersion: (version: ContextMenuVersion) => void;
  setShowManualLocationButton: (show: boolean) => void;
}

export const useDevPrefsStore = create<DevPrefsState>((set) => ({
  showRailSlots: false,
  showMenuSlots: false,
  contextMenuVersion: 'v1',
  showManualLocationButton: true,
  setShowRailSlots: (showRailSlots) => set({ showRailSlots }),
  setShowMenuSlots: (showMenuSlots) => set({ showMenuSlots }),
  setContextMenuVersion: (contextMenuVersion) => set({ contextMenuVersion }),
  setShowManualLocationButton: (showManualLocationButton) =>
    set({ showManualLocationButton }),
}));
