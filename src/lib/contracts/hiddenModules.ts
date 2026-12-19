import { create } from 'zustand';
import type { LucideIcon } from 'lucide-react';
import type { MessageKey } from '@/lib/i18n';

/**
 * Lista modułów wyłączonych z menu (rail: false) — wypełniana przez rejestr
 * modułów (`modules/registry.ts`) i czytana przez Ustawienia → Moduły.
 * Kontrakt w `lib/` zamiast importu rejestru z modułu (brak cyklu importów).
 */
export interface HiddenModuleInfo {
  id: string;
  titleKey: MessageKey;
  descriptionKey?: MessageKey;
  icon: LucideIcon;
}

interface HiddenModulesState {
  items: HiddenModuleInfo[];
  setItems: (items: HiddenModuleInfo[]) => void;
}

export const useHiddenModulesStore = create<HiddenModulesState>((set) => ({
  items: [],
  setItems: (items) => set({ items }),
}));
