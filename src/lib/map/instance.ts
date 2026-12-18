import type { Map as MapLibreMap } from 'maplibre-gl';

/**
 * Wewnętrzny uchwyt instancji MapLibre. Moduły nie mają do niego dostępu —
 * korzystają wyłącznie z fasady `@/lib/map/api` i stanu `@/lib/map/runtime`.
 */
let mapInstance: MapLibreMap | null = null;

export function getRawMap(): MapLibreMap | null {
  return mapInstance;
}

export function setRawMap(map: MapLibreMap | null): void {
  mapInstance = map;
}
