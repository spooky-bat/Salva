import type { Feature, FeatureCollection, LineString } from 'geojson';
import {
  getUtmZoneNumber,
  latLonToUtm,
  utmToLatLon,
} from '@/lib/geo/coords';

export interface GridBounds {
  west: number;
  east: number;
  south: number;
  north: number;
}

const WGS84_STEPS = [
  0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10,
  20, 30,
];

const METRIC_STEPS = [
  10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000,
];

const MAX_LINES = 20;

function lineFeature(
  ax: number,
  ay: number,
  bx: number,
  by: number
): Feature<LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: [
        [ax, ay],
        [bx, by],
      ],
    },
  };
}

function chooseWgsStep(spanLon: number, spanLat: number): number {
  for (const step of WGS84_STEPS) {
    if (spanLon / step <= MAX_LINES && spanLat / step <= MAX_LINES) {
      return step;
    }
  }
  return 30;
}

function buildWgs84Grid(bounds: GridBounds): FeatureCollection {
  const west = Math.max(-180, bounds.west);
  const east = Math.min(180, bounds.east);
  const south = Math.max(-85, bounds.south);
  const north = Math.min(85, bounds.north);
  const spanLon = Math.max(1e-9, east - west);
  const spanLat = Math.max(1e-9, north - south);
  const step = chooseWgsStep(spanLon, spanLat);
  const features: Feature<LineString>[] = [];

  const startLat = Math.ceil(south / step) * step;
  for (let lat = startLat; lat <= north + 1e-9; lat += step) {
    if (lat < -85 || lat > 85) continue;
    features.push(lineFeature(west - 0.5, lat, east + 0.5, lat));
  }

  const startLon = Math.ceil(west / step) * step;
  for (let lon = startLon; lon <= east + 1e-9; lon += step) {
    if (lon < -180 || lon > 180) continue;
    features.push(lineFeature(lon, south - 0.5, lon, north + 0.5));
  }

  return { type: 'FeatureCollection', features };
}

function buildMetricGrid(
  bounds: GridBounds,
  centerLat: number,
  centerLon: number
): FeatureCollection {
  const zone = getUtmZoneNumber(centerLat, centerLon);
  const hemisphere: 'N' | 'S' = centerLat >= 0 ? 'N' : 'S';

  const corners = [
    latLonToUtm(bounds.south, bounds.west, zone),
    latLonToUtm(bounds.south, bounds.east, zone),
    latLonToUtm(bounds.north, bounds.west, zone),
    latLonToUtm(bounds.north, bounds.east, zone),
  ];

  let minE = Math.min(...corners.map((c) => c.easting));
  let maxE = Math.max(...corners.map((c) => c.easting));
  let minN = Math.min(...corners.map((c) => c.northing));
  let maxN = Math.max(...corners.map((c) => c.northing));

  const padE = Math.max(200, (maxE - minE) * 0.2);
  const padN = Math.max(200, (maxN - minN) * 0.2);
  minE -= padE;
  maxE += padE;
  minN -= padN;
  maxN += padN;

  const spanE = Math.max(1, maxE - minE);
  const spanN = Math.max(1, maxN - minN);
  let step = 100000;
  for (const candidate of METRIC_STEPS) {
    if (spanE / candidate <= MAX_LINES && spanN / candidate <= MAX_LINES) {
      step = candidate;
      break;
    }
  }

  const features: Feature<LineString>[] = [];

  const addLine = (
    a: { lat: number; lon: number },
    b: { lat: number; lon: number }
  ) => {
    if (
      !Number.isFinite(a.lat) ||
      !Number.isFinite(a.lon) ||
      !Number.isFinite(b.lat) ||
      !Number.isFinite(b.lon)
    ) {
      return;
    }
    features.push(lineFeature(a.lon, a.lat, b.lon, b.lat));
  };

  const startE = Math.ceil(minE / step) * step;
  for (let e = startE; e <= maxE; e += step) {
    addLine(
      utmToLatLon(zone, hemisphere, e, minN),
      utmToLatLon(zone, hemisphere, e, maxN)
    );
  }

  const startN = Math.ceil(minN / step) * step;
  for (let n = startN; n <= maxN; n += step) {
    addLine(
      utmToLatLon(zone, hemisphere, minE, n),
      utmToLatLon(zone, hemisphere, maxE, n)
    );
  }

  return { type: 'FeatureCollection', features };
}

export function buildGrids(
  bounds: GridBounds,
  centerLat: number,
  centerLon: number
): {
  wgs84: FeatureCollection;
  metric: FeatureCollection;
} {
  return {
    wgs84: buildWgs84Grid(bounds),
    metric: buildMetricGrid(bounds, centerLat, centerLon),
  };
}
