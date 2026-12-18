const EARTH_RADIUS_M = 6371008.8;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface LatLon {
  lat: number;
  lon: number;
}

export function distanceM(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLon = (b.lon - a.lon) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Azymut geodezyjny (od północy, zgodnie z ruchem wskazówek zegara), 0..360°. */
export function azimuthDeg(from: LatLon, to: LatLon): number {
  const lat1 = from.lat * DEG_TO_RAD;
  const lat2 = to.lat * DEG_TO_RAD;
  const dLon = (to.lon - from.lon) * DEG_TO_RAD;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) * RAD_TO_DEG + 360) % 360;
}

export function destinationPoint(
  origin: LatLon,
  bearing: number,
  distance: number
): LatLon {
  const brng = bearing * DEG_TO_RAD;
  const lat1 = origin.lat * DEG_TO_RAD;
  const lon1 = origin.lon * DEG_TO_RAD;
  const angular = distance / EARTH_RADIUS_M;
  const sinLat1 = Math.sin(lat1);
  const cosLat1 = Math.cos(lat1);
  const sinAng = Math.sin(angular);
  const cosAng = Math.cos(angular);
  const lat2 = Math.asin(
    sinLat1 * cosAng + cosLat1 * sinAng * Math.cos(brng)
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * sinAng * cosLat1,
      cosAng - sinLat1 * Math.sin(lat2)
    );
  return { lat: lat2 * RAD_TO_DEG, lon: lon2 * RAD_TO_DEG };
}

/** Pierścień wielokąta koła [lon, lat], zamknięty. */
export function circlePolygonRing(
  center: LatLon,
  radiusM: number,
  steps = 64
): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const p = destinationPoint(center, (i * 360) / steps, radiusM);
    ring.push([p.lon, p.lat]);
  }
  ring.push(ring[0]);
  return ring;
}

export interface GeoBounds {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** Prostokąt otaczający koło (WGS84) — do dopasowania widoku mapy. */
export function circleBounds(center: LatLon, radiusM: number): GeoBounds {
  const north = destinationPoint(center, 0, radiusM);
  const south = destinationPoint(center, 180, radiusM);
  const east = destinationPoint(center, 90, radiusM);
  const west = destinationPoint(center, 270, radiusM);
  return {
    west: Math.min(west.lon, east.lon),
    east: Math.max(west.lon, east.lon),
    south: Math.min(south.lat, north.lat),
    north: Math.max(south.lat, north.lat),
  };
}

/** Losuje punkt jednostajnie z wnętrza koła (promień, azymut). */
export function randomPointInCircle(
  center: LatLon,
  radiusM: number,
  rng: () => number = Math.random
): LatLon {
  const r = radiusM * Math.sqrt(rng());
  const bearing = rng() * 360;
  return destinationPoint(center, bearing, r);
}

export function formatDistanceM(meters: number): string {
  if (meters >= 10000) return `${(meters / 1000).toFixed(1)} km`;
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

export function formatAzimuth(deg: number): string {
  return `${deg.toFixed(1)}°`;
}

export function formatElevM(meters: number | null): string {
  if (meters === null) return '—';
  return `${Math.round(meters)} m`;
}

export function formatDateTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return new Date(ts).toISOString();
  }
}
