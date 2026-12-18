import { create } from 'zustand';
import type { Map as MapLibreMap } from 'maplibre-gl';

export interface MapPoint {
  lat: number;
  lon: number;
}

export interface MapTap extends MapPoint {
  elevM: number | null;
}

export interface PickMeta {
  /** Podpowiedź pokazywana nad mapą na czas wskazywania. */
  hint?: string;
  /** Wywoływane przy anulowaniu wskazywania z poziomu shella. */
  onCancel?: () => void;
}

type PickHandler = (lat: number, lon: number, elevM: number | null) => void;

interface PickRegistration extends PickMeta {
  handler: PickHandler;
}

interface MapRuntimeState {
  map: MapLibreMap | null;
  ready: boolean;
  center: MapPoint | null;
  centerElevM: number | null;
  lastTap: MapTap | null;
  activePickId: string | null;
  activePickHint: string | null;
}

export const useMapRuntime = create<MapRuntimeState>(() => ({
  map: null,
  ready: false,
  center: null,
  centerElevM: null,
  lastTap: null,
  activePickId: null,
  activePickHint: null,
}));

const pickHandlers = new Map<string, PickRegistration>();

export function setMapInstance(map: MapLibreMap | null): void {
  useMapRuntime.setState({ map, ready: false });
}

export function setMapReady(ready: boolean): void {
  useMapRuntime.setState({ ready });
}

export function setMapCenter(
  lat: number,
  lon: number,
  elevM: number | null
): void {
  useMapRuntime.setState({ center: { lat, lon }, centerElevM: elevM });
}

export function setMapLastTap(tap: MapTap): void {
  useMapRuntime.setState({ lastTap: tap });
}

export function setPickHandler(
  id: string,
  handler: PickHandler,
  meta: PickMeta = {}
): void {
  pickHandlers.set(id, { handler, hint: meta.hint, onCancel: meta.onCancel });
  useMapRuntime.setState({
    activePickId: id,
    activePickHint: meta.hint ?? null,
  });
}

export function clearPickHandler(id: string): void {
  if (!pickHandlers.has(id)) return;
  pickHandlers.delete(id);
  if (useMapRuntime.getState().activePickId === id) {
    useMapRuntime.setState({ activePickId: null, activePickHint: null });
  }
}

export function getActivePickHandler(): PickHandler | null {
  const { activePickId } = useMapRuntime.getState();
  if (!activePickId) return null;
  return pickHandlers.get(activePickId)?.handler ?? null;
}

/** Anuluje aktywne wskazywanie (przycisk „Anuluj” nad mapą). */
export function cancelActivePick(): void {
  const { activePickId } = useMapRuntime.getState();
  if (!activePickId) return;
  const registration = pickHandlers.get(activePickId);
  pickHandlers.delete(activePickId);
  useMapRuntime.setState({ activePickId: null, activePickHint: null });
  registration?.onCancel?.();
}

export function queryElevation(
  map: MapLibreMap | null,
  lat: number,
  lon: number
): number | null {
  if (!map) return null;
  try {
    const value = map.queryTerrainElevation([lon, lat]);
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}
