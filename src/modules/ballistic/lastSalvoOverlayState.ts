import { create } from 'zustand';

/**
 * Stan nakładki „Ostatni ostrzał” (sesyjny, bez zapisu):
 * `dismissedId` = id salwy, dla której użytkownik zamknął nakładkę X-em.
 * Nowa salwa ma nowe id, więc nakładka pokazuje się ponownie.
 */
interface LastSalvoOverlayState {
  dismissedId: string | null;
  dismiss: (salvoId: string) => void;
  restore: () => void;
}

export const useLastSalvoOverlayStore = create<LastSalvoOverlayState>(
  (set) => ({
    dismissedId: null,
    dismiss: (salvoId) => set({ dismissedId: salvoId }),
    restore: () => set({ dismissedId: null }),
  })
);
