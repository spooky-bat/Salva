/**
 * Konwersje WGS84 <-> UTM / MGRS.
 * Matematyka przeniesiona z referencyjnego Horyzontu (lib/grid/mgrs.ts),
 * samodzielna kopia w Salvy — bez importu z Horyzontu.
 */

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const UTM_K0 = 0.9996;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const LAT_BANDS = 'CDEFGHJKLMNPQRSTUVWX';
const COL_SETS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'] as const;
const ROW_SETS = ['ABCDEFGHJKLMNPQRSTUV', 'FGHJKLMNPQRSTUVABCDE'] as const;

const MGRS_MIN_LAT = -80;
const MGRS_MAX_LAT = 84;

export type MgrsPrecisionMeters = 1 | 10 | 100 | 1000 | 10000 | 100000;

export interface UtmCoordinate {
  zoneNumber: number;
  bandLetter: string;
  hemisphere: 'N' | 'S';
  easting: number;
  northing: number;
}

export interface MgrsCoordinate {
  zoneNumber: number;
  bandLetter: string;
  gzd: string;
  squareId: string;
  easting: number;
  northing: number;
  precisionM: MgrsPrecisionMeters;
  formatted: string;
}

function clampLatForMgrs(lat: number): number {
  return Math.max(MGRS_MIN_LAT, Math.min(MGRS_MAX_LAT - 1e-7, lat));
}

function normalizeLon(lon: number): number {
  if (!Number.isFinite(lon)) return 0;
  let wrapped = (((lon + 180) % 360) + 360) % 360 - 180;
  if (wrapped === -180 && lon > 0) wrapped = 180;
  return wrapped;
}

export function getMgrsBandLetter(lat: number): string {
  const clamped = clampLatForMgrs(lat);
  if (clamped >= 72) return 'X';
  const index = Math.floor((clamped + 80) / 8);
  return LAT_BANDS[Math.max(0, Math.min(LAT_BANDS.length - 1, index))];
}

export function getUtmZoneNumber(lat: number, lon: number): number {
  const nLon = normalizeLon(lon);
  let zoneNumber = Math.floor((nLon + 180) / 6) + 1;
  if (zoneNumber < 1) zoneNumber = 1;
  if (zoneNumber > 60) zoneNumber = 60;

  // Norwegia (32V)
  if (lat >= 56 && lat < 64 && nLon >= 3 && nLon < 12) {
    zoneNumber = 32;
  }

  // Svalbard (pas X)
  if (lat >= 72 && lat <= 84) {
    if (nLon >= 0 && nLon < 9) zoneNumber = 31;
    else if (nLon >= 9 && nLon < 21) zoneNumber = 33;
    else if (nLon >= 21 && nLon < 33) zoneNumber = 35;
    else if (nLon >= 33 && nLon < 42) zoneNumber = 37;
  }

  return zoneNumber;
}

export function latLonToUtm(
  latInput: number,
  lonInput: number,
  forcedZoneNumber?: number
): UtmCoordinate {
  const lat = clampLatForMgrs(latInput);
  const lon = normalizeLon(lonInput);
  const bandLetter = getMgrsBandLetter(lat);
  const zoneNumber = forcedZoneNumber ?? getUtmZoneNumber(lat, lon);

  const phi = lat * DEG_TO_RAD;
  const lambda = lon * DEG_TO_RAD;
  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3;
  const lambda0 = lonOrigin * DEG_TO_RAD;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const t = tanPhi * tanPhi;
  const c = WGS84_EP2 * cosPhi * cosPhi;
  const a = cosPhi * (lambda - lambda0);

  const e4 = WGS84_E2 * WGS84_E2;
  const e6 = e4 * WGS84_E2;

  const m =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi -
      ((3 * WGS84_E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) *
        Math.sin(2 * phi) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) -
      ((35 * e6) / 3072) * Math.sin(6 * phi));

  const easting =
    UTM_K0 *
      n *
      (a +
        ((1 - t + c) * Math.pow(a, 3)) / 6 +
        ((5 - 18 * t + t * t + 72 * c - 58 * WGS84_EP2) * Math.pow(a, 5)) /
          120) +
    500000.0;

  let northing =
    UTM_K0 *
    (m +
      n *
        tanPhi *
        ((a * a) / 2 +
          ((5 - t + 9 * c + 4 * c * c) * Math.pow(a, 4)) / 24 +
          ((61 - 58 * t + t * t + 600 * c - 330 * WGS84_EP2) *
            Math.pow(a, 6)) /
            720));

  const hemisphere: 'N' | 'S' = lat >= 0 ? 'N' : 'S';
  if (lat < 0) {
    northing += 10000000.0;
  }

  return { zoneNumber, bandLetter, hemisphere, easting, northing };
}

export function utmToLatLon(
  zoneNumber: number,
  hemisphere: 'N' | 'S',
  easting: number,
  northing: number
): { lat: number; lon: number } {
  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const x = easting - 500000.0;
  const y = hemisphere === 'S' ? northing - 10000000.0 : northing;

  const m = y / UTM_K0;
  const mu =
    m /
    (WGS84_A *
      (1 -
        WGS84_E2 / 4 -
        (3 * WGS84_E2 * WGS84_E2) / 64 -
        (5 * Math.pow(WGS84_E2, 3)) / 256));

  const e12 = e1 * e1;
  const e13 = e12 * e1;
  const e14 = e13 * e1;

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e13) / 32) * Math.sin(2 * mu) +
    ((21 * e12) / 16 - (55 * e14) / 32) * Math.sin(4 * mu) +
    ((151 * e13) / 96) * Math.sin(6 * mu) +
    ((1097 * e14) / 512) * Math.sin(8 * mu);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);

  const n1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi1 * sinPhi1);
  const t1 = tanPhi1 * tanPhi1;
  const c1 = WGS84_EP2 * cosPhi1 * cosPhi1;
  const r1 =
    (WGS84_A * (1 - WGS84_E2)) /
    Math.pow(1 - WGS84_E2 * sinPhi1 * sinPhi1, 1.5);
  const d = x / (n1 * UTM_K0);

  const d2 = d * d;
  const d3 = d2 * d;
  const d4 = d3 * d;
  const d5 = d4 * d;
  const d6 = d5 * d;

  const latRad =
    phi1 -
    ((n1 * tanPhi1) / r1) *
      (d2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * WGS84_EP2) * d4) / 24 +
        ((61 +
          90 * t1 +
          298 * c1 +
          45 * t1 * t1 -
          252 * WGS84_EP2 -
          3 * c1 * c1) *
          d6) /
          720);

  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3;
  const lonRad =
    (d -
      ((1 + 2 * t1 + c1) * d3) / 6 +
      ((5 -
        2 * c1 +
        28 * t1 -
        3 * c1 * c1 +
        8 * WGS84_EP2 +
        24 * t1 * t1) *
        d5) /
        120) /
    cosPhi1;

  return {
    lat: latRad * RAD_TO_DEG,
    lon: lonOrigin + lonRad * RAD_TO_DEG,
  };
}

export function get100kSquareId(
  zoneNumber: number,
  easting: number,
  northing: number
): string {
  const setNumber = ((zoneNumber - 1) % 6) + 1;
  const colIdx = Math.floor(easting / 100000);
  const rowIdx = Math.floor(northing / 100000) % 20;

  const colSet = COL_SETS[(setNumber - 1) % 3];
  const rowSet = ROW_SETS[(setNumber - 1) % 2];

  const safeColIdx = (((colIdx - 1) % 8) + 8) % 8;
  const safeRowIdx = ((rowIdx % 20) + 20) % 20;

  return `${colSet[safeColIdx]}${rowSet[safeRowIdx]}`;
}

export function getMgrsPrecisionDigits(precisionM: MgrsPrecisionMeters): number {
  switch (precisionM) {
    case 100000:
      return 0;
    case 10000:
      return 1;
    case 1000:
      return 2;
    case 100:
      return 3;
    case 10:
      return 4;
    case 1:
    default:
      return 5;
  }
}

export function latLonToMgrs(
  lat: number,
  lon: number,
  precisionM: MgrsPrecisionMeters = 1
): MgrsCoordinate {
  const utm = latLonToUtm(lat, lon);
  const gzd = `${utm.zoneNumber}${utm.bandLetter}`;
  const squareId = get100kSquareId(utm.zoneNumber, utm.easting, utm.northing);
  const digits = getMgrsPrecisionDigits(precisionM);

  if (digits === 0) {
    return {
      zoneNumber: utm.zoneNumber,
      bandLetter: utm.bandLetter,
      gzd,
      squareId,
      easting: utm.easting,
      northing: utm.northing,
      precisionM,
      formatted: `${gzd} ${squareId}`,
    };
  }

  const modE = ((utm.easting % 100000) + 100000) % 100000;
  const modN = ((utm.northing % 100000) + 100000) % 100000;
  const eVal = Math.min(Math.pow(10, digits) - 1, Math.floor(modE / precisionM));
  const nVal = Math.min(Math.pow(10, digits) - 1, Math.floor(modN / precisionM));
  const eStr = String(eVal).padStart(digits, '0');
  const nStr = String(nVal).padStart(digits, '0');

  return {
    zoneNumber: utm.zoneNumber,
    bandLetter: utm.bandLetter,
    gzd,
    squareId,
    easting: utm.easting,
    northing: utm.northing,
    precisionM,
    formatted: `${gzd} ${squareId} ${eStr} ${nStr}`,
  };
}

export function formatMgrs(
  lat: number,
  lon: number,
  precisionM: MgrsPrecisionMeters = 1
): string {
  return latLonToMgrs(lat, lon, precisionM).formatted;
}

export function formatUtm(lat: number, lon: number): string {
  const utm = latLonToUtm(lat, lon);
  return `${utm.zoneNumber}${utm.hemisphere} ${Math.round(utm.easting)}E ${Math.round(utm.northing)}N`;
}

export function formatWgs84(lat: number, lon: number, decimals = 5): string {
  return `${lat.toFixed(decimals)}, ${lon.toFixed(decimals)}`;
}
