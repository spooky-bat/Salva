import type { Feature, LineString } from 'geojson';
import {
  filterEdgeTicks,
  formatWgs84AxisTick,
  formatWgs84StepLabel,
  getWgs84StepDecimals,
  intersectScreenPolylineWithEdge,
  selectAutoWgs84StepDeg,
} from './gridGeometry';
import type {
  GridBuildParams,
  GridBuildResult,
  GridEdgeTick,
  GridLineFeatureProps,
  GridLineKind,
} from './types';

const MAX_LINES_PER_AXIS = 45;

/**
 * Siatka geograficzna WGS84 (południki i równoleżniki) z etykietami stopni na
 * krawędziach ekranu. Port referencyjnego Horyzontu do modułu siatek Salvy.
 */
export function buildWgs84ViewportGrid(
  params: GridBuildParams
): GridBuildResult {
  const { bounds, zoom, centerLat, widthPx, heightPx, project } = params;
  const stepDeg = selectAutoWgs84StepDeg(zoom, centerLat);
  const decimals = getWgs84StepDecimals(stepDeg);
  const stepLabel = formatWgs84StepLabel(stepDeg);
  const approxStepM = Math.max(1, Math.round(stepDeg * 111320));

  const features: Feature<LineString, GridLineFeatureProps>[] = [];
  const rawTicks: GridEdgeTick[] = [];

  const west = Math.max(-180, bounds.west);
  const east = Math.min(180, bounds.east);
  const south = Math.max(-85, bounds.south);
  const north = Math.min(85, bounds.north);

  if (west >= east || south >= north) {
    return {
      stepM: approxStepM,
      stepLabel,
      primaryZoneLabel: 'WGS84',
      geoJson: { type: 'FeatureCollection', features: [] },
      edgeTicks: [],
      squareLabels: [],
    };
  }

  const startLonIdx = Math.ceil(west / stepDeg);
  const endLonIdx = Math.floor(east / stepDeg);
  const startLatIdx = Math.ceil(south / stepDeg);
  const endLatIdx = Math.floor(north / stepDeg);

  // Lekkie przedłużenie linii poza widok, żeby zawsze dochodziły do krawędzi
  // ekranu (analogicznie do przycięcia UTM/MGRS) i miały etykiety na wszystkich bokach.
  const lonPad = Math.max(0.01, (east - west) * 0.12);
  const latPad = Math.max(0.01, (north - south) * 0.12);
  const lineWest = Math.max(-180, west - lonPad);
  const lineEast = Math.min(180, east + lonPad);
  const lineSouth = Math.max(-89, south - latPad);
  const lineNorth = Math.min(89, north + latPad);

  // Południki (stała długość geograficzna)
  const lonCount = endLonIdx - startLonIdx + 1;
  const lonStride =
    lonCount > MAX_LINES_PER_AXIS
      ? Math.ceil(lonCount / MAX_LINES_PER_AXIS)
      : 1;

  for (let idx = startLonIdx; idx <= endLonIdx; idx += lonStride) {
    const lon = Number((idx * stepDeg).toFixed(7));
    if (lon < -180 || lon > 180) continue;

    const isPrime =
      Math.abs(lon) < 1e-8 || Math.abs(Math.abs(lon) - 180) < 1e-8;
    const isMajor = isPrime || idx % 5 === 0;
    const kind: GridLineKind = isPrime ? 'gzd' : isMajor ? 'major' : 'minor';
    const label = formatWgs84AxisTick(lon, 'lon', decimals);

    const coords: [number, number][] = [
      [lon, lineSouth],
      [lon, lineNorth],
    ];

    features.push({
      type: 'Feature',
      properties: { kind, axis: 'lon', gzd: 'WGS84', label },
      geometry: { type: 'LineString', coordinates: coords },
    });

    const screenPts = coords.map(([lo, la]) => project(lo, la));
    const topX = intersectScreenPolylineWithEdge(screenPts, 'top', 4);
    if (topX !== null) {
      rawTicks.push({
        id: `wgs-t-${idx}`,
        side: 'top',
        posPx: topX,
        label,
        kind,
        valueM: lon,
      });
    }
    const botX = intersectScreenPolylineWithEdge(
      screenPts,
      'bottom',
      heightPx - 4
    );
    if (botX !== null) {
      rawTicks.push({
        id: `wgs-b-${idx}`,
        side: 'bottom',
        posPx: botX,
        label,
        kind,
        valueM: lon,
      });
    }
  }

  // Równoleżniki (stała szerokość geograficzna)
  const latCount = endLatIdx - startLatIdx + 1;
  const latStride =
    latCount > MAX_LINES_PER_AXIS
      ? Math.ceil(latCount / MAX_LINES_PER_AXIS)
      : 1;

  for (let idx = startLatIdx; idx <= endLatIdx; idx += latStride) {
    const lat = Number((idx * stepDeg).toFixed(7));
    if (lat < -85 || lat > 85) continue;

    const isEquator = Math.abs(lat) < 1e-8;
    const isMajor = isEquator || idx % 5 === 0;
    const kind: GridLineKind = isEquator ? 'gzd' : isMajor ? 'major' : 'minor';
    const label = formatWgs84AxisTick(lat, 'lat', decimals);

    const coords: [number, number][] = [
      [lineWest, lat],
      [lineEast, lat],
    ];

    features.push({
      type: 'Feature',
      properties: { kind, axis: 'lat', gzd: 'WGS84', label },
      geometry: { type: 'LineString', coordinates: coords },
    });

    const screenPts = coords.map(([lo, la]) => project(lo, la));
    const leftY = intersectScreenPolylineWithEdge(screenPts, 'left', 4);
    if (leftY !== null) {
      rawTicks.push({
        id: `wgs-l-${idx}`,
        side: 'left',
        posPx: leftY,
        label,
        kind,
        valueM: lat,
      });
    }
    const rightY = intersectScreenPolylineWithEdge(
      screenPts,
      'right',
      widthPx - 4
    );
    if (rightY !== null) {
      rawTicks.push({
        id: `wgs-r-${idx}`,
        side: 'right',
        posPx: rightY,
        label,
        kind,
        valueM: lat,
      });
    }
  }

  return {
    stepM: approxStepM,
    stepLabel,
    primaryZoneLabel: 'WGS84',
    geoJson: { type: 'FeatureCollection', features },
    edgeTicks: filterEdgeTicks(rawTicks, widthPx, heightPx, 78, 28),
    squareLabels: [],
  };
}
