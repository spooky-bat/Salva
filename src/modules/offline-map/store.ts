import { create } from 'zustand';
import type { OfflineBounds } from '@/lib/contracts/offlineMap';

export type OfflineDownloadJob =
  | { status: 'idle' }
  | { status: 'running'; done: number; total: number }
  | { status: 'done'; tileCount: number }
  | { status: 'error'; message: string };

interface OfflineMapUiState {
  /** Obszar wybrany do zapisania (bieżący widok albo prostokąt). */
  pendingBounds: OfflineBounds | null;
  /** Pierwszy narożnik prostokąta w trakcie wskazywania kursorem. */
  cornerA: { lat: number; lon: number } | null;
  job: OfflineDownloadJob;
  setPendingBounds: (bounds: OfflineBounds | null) => void;
  setCornerA: (corner: { lat: number; lon: number } | null) => void;
  setJob: (job: OfflineDownloadJob) => void;
}

/** Stan tymczasowy modułu (nie jest zapisywany w localStorage). */
export const useOfflineMapUiStore = create<OfflineMapUiState>((set) => ({
  pendingBounds: null,
  cornerA: null,
  job: { status: 'idle' },
  setPendingBounds: (pendingBounds) => set({ pendingBounds }),
  setCornerA: (cornerA) => set({ cornerA }),
  setJob: (job) => set({ job }),
}));
