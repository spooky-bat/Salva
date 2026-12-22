import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap, RasterTileSource } from 'maplibre-gl';
import {
  OFFLINE_OSM_CACHE_NAME,
  OFFLINE_OSM_PROTOCOL,
  offlineTileTemplate,
  osmTileUrl,
  useOfflineMapStore,
  type OfflineMapMode,
} from '@/lib/contracts/offlineMap';

/**
 * Cienki adapter pomiędzy MapLibre a lokalnym cache kafelków OSM.
 *
 * Źródło `osm` używa protokołu `salva-osm://`. Handler czyta aktualny tryb
 * z kontraktu `offlineMap`:
 *  - `online`  – zawsze sieć (bez zapisu),
 *  - `hybrid`  – najpierw cache, potem sieć + zapis odwiedzonych kafli,
 *  - `offline` – wyłącznie cache (brak sieci).
 */

const TILE_URL_RE = /^salva-osm:\/\/tile\/(\d+)\/(\d+)\/(\d+)\.png/i;
const PROTOCOL_TIMEOUT_MS = 15000;

let registered = false;

async function cacheOpen(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(OFFLINE_OSM_CACHE_NAME);
  } catch {
    return null;
  }
}

function abortError(): Error {
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}

export function registerOfflineTileProtocol(): void {
  if (registered) return;
  registered = true;

  maplibregl.addProtocol(OFFLINE_OSM_PROTOCOL, async (params, abortController) => {
    if (abortController.signal.aborted) throw abortError();
    const match = TILE_URL_RE.exec(String(params.url));
    if (!match) throw new Error(`Invalid offline tile URL: ${params.url}`);
    const z = Number(match[1]);
    const x = Number(match[2]);
    const y = Number(match[3]);
    const url = osmTileUrl(z, x, y);
    const mode = useOfflineMapStore.getState().mode;

    if (mode === 'hybrid' || mode === 'offline') {
      const cache = await cacheOpen();
      if (cache) {
        const cached = await cache.match(url);
        if (cached) {
          return { data: await cached.arrayBuffer() };
        }
      }
      if (mode === 'offline') {
        throw new Error(`Offline tile missing: ${z}/${x}/${y}`);
      }
    }

    const timeout = new AbortController();
    const timer = window.setTimeout(
      () => timeout.abort(),
      PROTOCOL_TIMEOUT_MS
    );
    const onAbort = () => timeout.abort();
    abortController.signal.addEventListener('abort', onAbort, { once: true });
    try {
      const response = await fetch(url, { signal: timeout.signal });
      if (!response.ok) {
        throw new Error(`Tile HTTP ${response.status}: ${z}/${x}/${y}`);
      }
      if (mode === 'hybrid') {
        const cache = await cacheOpen();
        if (cache) {
          try {
            await cache.put(url, response.clone());
          } catch {
            // Brak miejsca / prywatny tryb — kafel nadal wraca do mapy.
          }
        }
      }
      return { data: await response.arrayBuffer() };
    } finally {
      window.clearTimeout(timer);
      abortController.signal.removeEventListener('abort', onAbort);
    }
  });
}

/** Wymusza ponowne pobranie kafli po zmianie trybu (online/hybryda/offline). */
export function applyOfflineTileMode(
  map: MapLibreMap,
  mode: OfflineMapMode
): void {
  try {
    const source = map.getSource('osm') as RasterTileSource | undefined;
    if (!source || typeof source.setTiles !== 'function') return;
    source.setTiles([offlineTileTemplate(mode)]);
  } catch {
    // Styl może się jeszcze ładować / mapa została usunięta — ignorujemy.
  }
}
