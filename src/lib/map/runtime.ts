import { create } from 'zustand';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { setRawMap } from './instance';
import { refreshCursorValidity } from '@/lib/contracts/cursor';

export interface MapPoint {
  lat: number;
  lon: number;
}

interface MapRuntimeState {
  ready: boolean;
  center: MapPoint | null;
  centerElevM: number | null;
  /** Obrót mapy w stopniach (0 = północ u góry). */
  bearing: number;
}

export const useMapRuntime = create<MapRuntimeState>(() => ({
  ready: false,
  center: null,
  centerElevM: null,
  bearing: 0,
}));

/** Rejestruje wewnętrzną instancję mapy (tylko `map-core` przez runtime). */
export function setMapInstance(map: MapLibreMap | null): void {
  setRawMap(map);
  useMapRuntime.setState({ ready: false });
}

export function setMapReady(ready: boolean): void {
  useMapRuntime.setState({ ready });
}

export function setMapBearing(bearing: number): void {
  if (!Number.isFinite(bearing)) return;
  useMapRuntime.setState({ bearing });
}

export function setMapCenter(
  lat: number,
  lon: number,
  elevM: number | null
): void {
  useMapRuntime.setState({ center: { lat, lon }, centerElevM: elevM });
  refreshCursorValidity(lat, lon);
}
