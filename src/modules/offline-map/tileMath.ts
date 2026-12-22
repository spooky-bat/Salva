import type { OfflineBounds } from '@/lib/contracts/offlineMap';

export interface TileCoord {
  z: number;
  x: number;
  y: number;
}

const MAX_LAT = 85.05112878;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function tileRange(
  bounds: OfflineBounds,
  z: number
): { minY: number; maxY: number; rawMinX: number; rawMaxX: number } {
  const n = 2 ** z;
  const south = clamp(bounds.south, -MAX_LAT, MAX_LAT);
  const north = clamp(bounds.north, -MAX_LAT, MAX_LAT);
  const latToY = (lat: number) => {
    const rad = (lat * Math.PI) / 180;
    const y = Math.floor(
      ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n
    );
    return clamp(y, 0, n - 1);
  };
  const minY = latToY(north);
  const maxY = latToY(south);

  let west = bounds.west;
  let east = bounds.east;
  while (east < west) east += 360;
  const width = Math.min(360, east - west);
  const startLon = normalizeLon(west);

  if (width >= 360) {
    return { minY, maxY, rawMinX: 0, rawMaxX: n - 1 };
  }
  const rawMinX = Math.floor(((startLon + 180) / 360) * n);
  const rawMaxX = Math.min(
    n - 1,
    Math.floor(((startLon + width + 180) / 360) * n)
  );
  return { minY, maxY, rawMinX, rawMaxX };
}

function wrapX(rawX: number, z: number): number {
  const n = 2 ** z;
  return ((rawX % n) + n) % n;
}

/** Liczba kafli potrzebnych do pokrycia obszaru dla zakresu zoomu (włącznie). */
export function countTiles(
  bounds: OfflineBounds,
  minZoom: number,
  maxZoom: number
): number {
  const zMin = Math.max(0, Math.min(minZoom, maxZoom));
  const zMax = Math.min(18, Math.max(minZoom, maxZoom));
  let total = 0;
  for (let z = zMin; z <= zMax; z++) {
    const range = tileRange(bounds, z);
    const cols = range.rawMaxX - range.rawMinX + 1;
    const rows = range.maxY - range.minY + 1;
    total += Math.max(0, cols) * Math.max(0, rows);
  }
  return total;
}

/** Lista unikalnych kafli obszaru (używaj po sprawdzeniu limitu `countTiles`). */
export function generateTiles(
  bounds: OfflineBounds,
  minZoom: number,
  maxZoom: number
): TileCoord[] {
  const zMin = Math.max(0, Math.min(minZoom, maxZoom));
  const zMax = Math.min(18, Math.max(minZoom, maxZoom));
  const tiles: TileCoord[] = [];
  const seen = new Set<string>();
  for (let z = zMin; z <= zMax; z++) {
    const { minY, maxY, rawMinX, rawMaxX } = tileRange(bounds, z);
    for (let y = minY; y <= maxY; y++) {
      for (let rawX = rawMinX; rawX <= rawMaxX; rawX++) {
        const x = wrapX(rawX, z);
        const key = `${z}/${x}/${y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        tiles.push({ z, x, y });
      }
    }
  }
  return tiles;
}

export function boundsFromCorners(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): OfflineBounds {
  return {
    west: Math.min(a.lon, b.lon),
    east: Math.max(a.lon, b.lon),
    south: Math.min(a.lat, b.lat),
    north: Math.max(a.lat, b.lat),
  };
}
