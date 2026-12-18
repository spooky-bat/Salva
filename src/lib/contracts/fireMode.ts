import { create } from 'zustand';

/**
 * Wspólny stan trybu Ostrzał (niezależny od widoczności szuflady modułu).
 * Tryb włącza się przy wejściu w Ostrzał i trwa, dopóki użytkownik go
 * świadomie nie wyłączy (ikona w pasku bocznym albo X „Wyjdź z trybu ostrzału”).
 */
interface FireModeState {
  active: boolean;
  enter: () => void;
  exit: () => void;
}

export const useFireModeStore = create<FireModeState>((set) => ({
  // Tryb Ostrzał jest trybem domyślnym po uruchomieniu aplikacji.
  active: true,
  enter: () => set({ active: true }),
  exit: () => set({ active: false }),
}));
