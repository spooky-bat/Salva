import { create } from 'zustand';
import { loadStored, saveStored } from '@/lib/persist';

/**
 * Wspólny kontrakt lokalnego zapisu kafelków mapy (tylko podkład OSM).
 *
 * Trzyma tryb pracy kafelków (`online` / `hybryda` / `offline`) oraz listę
 * zapisanych obszarów. Warstwa mapy (`lib/map`) czyta stąd tryb i nazwę cache,
 * a moduł `modules/offline-map` prowadzi pobieranie i UI. Dzięki temu podmiana
 * wnętrza modułu (np. na PMTiles) nie wymaga zmian w mapie ani w innych modułach.
 */

export type OfflineMapMode = 'online' | 'hybrid' | 'offline';

export interface OfflineBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface OfflineMapArea {
  id: string;
  name: string;
  createdAt: number;
  bounds: OfflineBounds;
  minZoom: number;
  maxZoom: number;
  tileCount: number;
  sizeBytes: number;
}

export const OFFLINE_MAP_STORAGE_KEY = 'salva.offline-map.v1';
export const OFFLINE_OSM_CACHE_NAME = 'salva-offline-osm-v1';
export const OFFLINE_OSM_PROTOCOL = 'salva-osm';
export const OFFLINE_MAX_AREA_TILES = 3000;
export const OFFLINE_MIN_ZOOM = 1;
export const OFFLINE_MAX_ZOOM = 18;

export function osmTileUrl(z: number, x: number, y: number): string {
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

/** Szablon URL kafelków podawany MapLibre (obsługiwany przez protokół `salva-osm`). */
export function offlineTileTemplate(mode: OfflineMapMode): string {
  return `${OFFLINE_OSM_PROTOCOL}://tile/{z}/{x}/{y}.png?m=${mode}`;
}

export function offlineCacheAvailable(): boolean {
  return typeof caches !== 'undefined';
}

function isMode(value: unknown): value is OfflineMapMode {
  return value === 'online' || value === 'hybrid' || value === 'offline';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function clampZoom(value: unknown, fallback: number): number {
  if (!isFiniteNumber(value)) return fallback;
  return Math.min(
    OFFLINE_MAX_ZOOM,
    Math.max(OFFLINE_MIN_ZOOM, Math.round(value))
  );
}

function sanitizeArea(value: unknown): OfflineMapArea | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.name !== 'string' || !raw.name) return null;
  const b = raw.bounds as Record<string, unknown> | null | undefined;
  if (
    !b ||
    !isFiniteNumber(b.west) ||
    !isFiniteNumber(b.east) ||
    !isFiniteNumber(b.south) ||
    !isFiniteNumber(b.north)
  ) {
    return null;
  }
  const minZoom = clampZoom(raw.minZoom, 10);
  const maxZoom = Math.max(minZoom, clampZoom(raw.maxZoom, minZoom));
  return {
    id: raw.id,
    name: raw.name,
    createdAt: isFiniteNumber(raw.createdAt) ? raw.createdAt : Date.now(),
    bounds: {
      west: b.west,
      south: b.south,
      east: b.east,
      north: b.north,
    },
    minZoom,
    maxZoom,
    tileCount: isFiniteNumber(raw.tileCount) ? Math.max(0, raw.tileCount) : 0,
    sizeBytes: isFiniteNumber(raw.sizeBytes) ? Math.max(0, raw.sizeBytes) : 0,
  };
}

interface StoredOfflineMap {
  mode?: unknown;
  areas?: unknown;
}

function loadInitial(): { mode: OfflineMapMode; areas: OfflineMapArea[] } {
  const stored = loadStored<StoredOfflineMap>(OFFLINE_MAP_STORAGE_KEY, {});
  const areas = Array.isArray(stored?.areas)
    ? stored.areas
        .map(sanitizeArea)
        .filter((area): area is OfflineMapArea => Boolean(area))
    : [];
  return {
    mode: isMode(stored?.mode) ? stored.mode : 'online',
    areas,
  };
}

interface OfflineMapState {
  mode: OfflineMapMode;
  areas: OfflineMapArea[];
  setMode: (mode: OfflineMapMode) => void;
  addArea: (area: OfflineMapArea) => void;
  removeArea: (id: string) => void;
  clearAreas: () => void;
}

export const useOfflineMapStore = create<OfflineMapState>((set, get) => {
  const persist = () => {
    saveStored(OFFLINE_MAP_STORAGE_KEY, {
      mode: get().mode,
      areas: get().areas,
    });
  };

  return {
    ...loadInitial(),

    setMode: (mode) => {
      if (!isMode(mode)) return;
      set({ mode });
      persist();
    },

    addArea: (area) => {
      if (get().areas.some((existing) => existing.id === area.id)) return;
      set({ areas: [...get().areas, area] });
      persist();
    },

    removeArea: (id) => {
      set({ areas: get().areas.filter((area) => area.id !== id) });
      persist();
    },

    clearAreas: () => {
      set({ areas: [] });
      persist();
    },
  };
});
