import { create } from 'zustand';

/**
 * Stan shella: która szuflada modułu jest otwarta. Niezależny od trybu Ostrzał
 * (szufladę można zwijać bez wychodzenia z trybu).
 */
interface ShellState {
  drawerModuleId: string | null;
  openDrawer: (id: string) => void;
  closeDrawer: () => void;
  toggleDrawer: (id: string) => void;
}

export const useShellStore = create<ShellState>((set) => ({
  drawerModuleId: null,
  openDrawer: (id) => set({ drawerModuleId: id }),
  closeDrawer: () => set({ drawerModuleId: null }),
  toggleDrawer: (id) =>
    set((s) => ({ drawerModuleId: s.drawerModuleId === id ? null : id })),
}));
