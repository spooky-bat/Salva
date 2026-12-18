import { create } from 'zustand';

export interface ContextMenuTarget {
  /** Pozycja ekranowa kliknięcia (px) w układzie okna. */
  x: number;
  y: number;
  lat?: number;
  lon?: number;
  /** Wymuś indeksy slotów W1/W2 (podgląd z opcji deweloperskich). */
  forceIndices?: boolean;
}

interface ContextMenuState {
  target: ContextMenuTarget | null;
  openAt: (target: ContextMenuTarget) => void;
  close: () => void;
}

/**
 * Wspólny stan menu kontekstowego (otwierane prawym przyciskiem na mapie
 * lub obiekcie mapowym). Stan ulotny — niezapisywany.
 */
export const useContextMenuStore = create<ContextMenuState>((set) => ({
  target: null,
  openAt: (target) => set({ target }),
  close: () => set({ target: null }),
}));

export function openContextMenu(target: ContextMenuTarget): void {
  useContextMenuStore.getState().openAt(target);
}

export function closeContextMenu(): void {
  useContextMenuStore.getState().close();
}
