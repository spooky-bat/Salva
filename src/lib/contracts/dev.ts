import { create } from 'zustand';

export type RadialMenuShape = 'circle' | 'hexagon' | 'sector';

export const RADIAL_MENU_SHAPES: RadialMenuShape[] = [
  'circle',
  'hexagon',
  'sector',
];

/**
 * Publiczny kontrakt opcji deweloperskich (tylko podgląd, stan ulotny —
 * nie zapisuje się między sesjami). Używany przez moduł ustawień, pasek boczny
 * i nakładkę podglądu menu kontekstowego.
 */
interface DevPrefsState {
  /** Kody S01..SNN przy ikonach lewego paska modułów. */
  showRailSlots: boolean;
  /** Podgląd pierścieniowego menu kontekstowego na mapie. */
  radialPreviewOpen: boolean;
  radialShape: RadialMenuShape;
  setShowRailSlots: (show: boolean) => void;
  setRadialPreviewOpen: (open: boolean) => void;
  setRadialShape: (shape: RadialMenuShape) => void;
}

export const useDevPrefsStore = create<DevPrefsState>((set) => ({
  showRailSlots: false,
  radialPreviewOpen: false,
  radialShape: 'sector',
  setShowRailSlots: (showRailSlots) => set({ showRailSlots }),
  setRadialPreviewOpen: (radialPreviewOpen) => set({ radialPreviewOpen }),
  setRadialShape: (radialShape) => {
    if (radialShape !== 'circle' && radialShape !== 'hexagon' && radialShape !== 'sector') {
      return;
    }
    set({ radialShape });
  },
}));
