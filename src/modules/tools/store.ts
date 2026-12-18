import { create } from 'zustand';
import { useGeoJsonStore } from '@/lib/contracts/geojson';
import { t } from '@/lib/i18n';

export type ToolsPickMode = 'idle' | 'measure' | 'marker';

export interface ToolPoint {
  lat: number;
  lon: number;
  elevM: number | null;
}

interface ToolsState {
  pickMode: ToolsPickMode;
  measureStart: ToolPoint | null;
  measureEnd: ToolPoint | null;
  markerLabel: string;
  lastSavedMarker: string | null;
  setPickMode: (mode: ToolsPickMode) => void;
  handlePick: (lat: number, lon: number, elevM: number | null) => void;
  setMarkerLabel: (label: string) => void;
  resetMeasure: () => void;
}

export const useToolsStore = create<ToolsState>((set, get) => ({
  pickMode: 'idle',
  measureStart: null,
  measureEnd: null,
  markerLabel: '',
  lastSavedMarker: null,

  setPickMode: (mode) => set({ pickMode: mode }),

  handlePick: (lat, lon, elevM) => {
    const state = get();
    if (state.pickMode === 'measure') {
      const point: ToolPoint = { lat, lon, elevM };
      if (!state.measureStart || state.measureEnd) {
        set({ measureStart: point, measureEnd: null });
      } else {
        set({ measureEnd: point, pickMode: 'idle' });
      }
      return;
    }
    if (state.pickMode === 'marker') {
      const label =
        state.markerLabel.trim() || t('tools.markerDefaultLabel');
      useGeoJsonStore.getState().addMarker(label, lat, lon);
      set({ pickMode: 'idle', lastSavedMarker: label, markerLabel: '' });
    }
  },

  setMarkerLabel: (label) => set({ markerLabel: label }),

  resetMeasure: () =>
    set({ measureStart: null, measureEnd: null, pickMode: 'idle' }),
}));
