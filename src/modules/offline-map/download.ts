import {
  OFFLINE_MAX_AREA_TILES,
  OFFLINE_OSM_CACHE_NAME,
  offlineCacheAvailable,
  osmTileUrl,
  useOfflineMapStore,
  type OfflineBounds,
  type OfflineMapArea,
} from '@/lib/contracts/offlineMap';
import { countTiles, generateTiles, type TileCoord } from './tileMath';

const DOWNLOAD_CONCURRENCY = 4;

let activeController: AbortController | null = null;

function abortError(): Error {
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}

export class TileLimitError extends Error {
  count: number;
  constructor(count: number) {
    super(`Tile limit exceeded: ${count}`);
    this.name = 'TileLimitError';
    this.count = count;
  }
}

export async function openOfflineCache(): Promise<Cache> {
  if (!offlineCacheAvailable()) {
    throw new Error('Cache Storage unavailable');
  }
  return caches.open(OFFLINE_OSM_CACHE_NAME);
}

function tileKeysOfAreas(areas: OfflineMapArea[]): Set<string> {
  const keys = new Set<string>();
  for (const area of areas) {
    for (const tile of generateTiles(
      area.bounds,
      area.minZoom,
      area.maxZoom
    )) {
      keys.add(osmTileUrl(tile.z, tile.x, tile.y));
    }
  }
  return keys;
}

async function deleteKeys(
  cache: Cache,
  keys: Iterable<string>,
  keep: Set<string>
): Promise<void> {
  let batch: Promise<boolean>[] = [];
  for (const key of keys) {
    if (keep.has(key)) continue;
    batch.push(cache.delete(key));
    if (batch.length >= 64) {
      await Promise.all(batch);
      batch = [];
    }
  }
  if (batch.length > 0) await Promise.all(batch);
}

export function cancelActiveDownload(): void {
  activeController?.abort();
}

export interface DownloadAreaParams {
  name: string;
  bounds: OfflineBounds;
  minZoom: number;
  maxZoom: number;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Pobiera kafle OSM dla obszaru i zapisuje je w Cache Storage.
 * Przy błędzie lub anulowaniu usuwa kafle zapisane w tym przebiegu, których
 * nie pokrywają wcześniej zapisane obszary.
 */
export async function downloadOfflineArea(
  params: DownloadAreaParams
): Promise<OfflineMapArea> {
  const total = countTiles(params.bounds, params.minZoom, params.maxZoom);
  if (total <= 0) throw new Error('No tiles in selected area');
  if (total > OFFLINE_MAX_AREA_TILES) throw new TileLimitError(total);

  const tiles = generateTiles(params.bounds, params.minZoom, params.maxZoom);
  const cache = await openOfflineCache();
  const controller = new AbortController();
  activeController = controller;
  const { signal } = controller;

  const savedBefore = useOfflineMapStore.getState().areas;
  const keepBefore = tileKeysOfAreas(savedBefore);
  const written: string[] = [];
  let sizeBytes = 0;
  let done = 0;
  let firstError: unknown = null;
  let nextIndex = 0;

  const processTile = async (tile: TileCoord) => {
    const url = osmTileUrl(tile.z, tile.x, tile.y);
    const cached = await cache.match(url);
    if (cached) {
      const buf = await cached.arrayBuffer();
      sizeBytes += buf.byteLength;
      return;
    }
    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${tile.z}/${tile.x}/${tile.y})`);
    }
    const buf = await response.arrayBuffer();
    if (signal.aborted) throw abortError();
    const contentType = response.headers.get('Content-Type') || 'image/png';
    await cache.put(
      url,
      new Response(buf, { status: 200, headers: { 'Content-Type': contentType } })
    );
    written.push(url);
    sizeBytes += buf.byteLength;
  };

  const worker = async () => {
    while (!signal.aborted) {
      const index = nextIndex++;
      if (index >= tiles.length) return;
      try {
        await processTile(tiles[index]);
        done++;
        params.onProgress?.(done, total);
      } catch (err) {
        if (!firstError) firstError = err;
        controller.abort();
        return;
      }
    }
  };

  try {
    const workerCount = Math.min(DOWNLOAD_CONCURRENCY, tiles.length);
    await Promise.all(
      Array.from({ length: workerCount }, () => worker())
    );
    if (firstError) throw firstError;
    if (signal.aborted) throw abortError();

    const area: OfflineMapArea = {
      id: `area-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: params.name,
      createdAt: Date.now(),
      bounds: { ...params.bounds },
      minZoom: Math.max(0, Math.min(params.minZoom, params.maxZoom)),
      maxZoom: Math.min(18, Math.max(params.minZoom, params.maxZoom)),
      tileCount: total,
      sizeBytes,
    };
    useOfflineMapStore.getState().addArea(area);
    return area;
  } catch (err) {
    try {
      const keep = new Set(keepBefore);
      for (const key of tileKeysOfAreas(useOfflineMapStore.getState().areas)) {
        keep.add(key);
      }
      await deleteKeys(cache, written, keep);
    } catch {
      // Nie udało się posprzątać — błąd zapisu pozostaje błędem głównym.
    }
    throw err;
  } finally {
    if (activeController === controller) activeController = null;
  }
}

/** Usuwa obszar z listy i czyści jego kafle nieużywane przez inne obszary. */
export async function deleteOfflineArea(id: string): Promise<void> {
  const state = useOfflineMapStore.getState();
  const area = state.areas.find((item) => item.id === id);
  if (!area) return;
  if (offlineCacheAvailable()) {
    try {
      const cache = await openOfflineCache();
      const remaining = state.areas.filter((item) => item.id !== id);
      const keep = tileKeysOfAreas(remaining);
      const keys = generateTiles(area.bounds, area.minZoom, area.maxZoom).map(
        (tile) => osmTileUrl(tile.z, tile.x, tile.y)
      );
      await deleteKeys(cache, keys, keep);
    } catch {
      // Brak dostępu do cache — nadal usuwamy wpis obszaru.
    }
  }
  useOfflineMapStore.getState().removeArea(id);
}

/** Liczba kafelków aktualnie trzymanych w lokalnym cache (zapisane + hybryda). */
export async function countCachedTiles(): Promise<number> {
  if (!offlineCacheAvailable()) return 0;
  try {
    const cache = await caches.open(OFFLINE_OSM_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}
