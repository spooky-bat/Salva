import { create } from 'zustand';
import type { ComponentType } from 'react';

/**
 * Rejestr sekcji Ustawień → Wygląd zgłaszanych przez moduły.
 * Wypełniany przez `modules/registry.ts` na podstawie manifestów modułów
 * (`SalvaModule.AppearanceSection`). Odpięcie modułu z rejestru automatycznie
 * usuwa jego sekcję z Wyglądu — Ustawienia nie znają konkretnych modułów.
 */
export interface AppearanceSectionInfo {
  id: string;
  order: number;
  Component: ComponentType;
}

interface AppearanceSectionsState {
  sections: AppearanceSectionInfo[];
  setSections: (sections: AppearanceSectionInfo[]) => void;
}

export const useAppearanceSectionsStore = create<AppearanceSectionsState>(
  (set) => ({
    sections: [],
    setSections: (sections) => set({ sections }),
  })
);
