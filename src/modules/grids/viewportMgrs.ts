import type { Feature, LineString } from 'geojson';
import {
  formatMgrs,
  get100kSquareId,
  latLonToUtm,
  utmToLatLon,
} from '@/lib/geo/coords';
import {
  appendClippedPolyline,
  filterEdgeTicks,
  formatMetricStepLabel,
  formatMgrsAxisLabel,
  intersectScreenPolylineWithEdge,
  selectAutoMetricStepMeters,
} from './gridGeometry';
import type {
  GeoViewportBounds,
  GridBuildParams,
  GridBuildResult,
  GridEdgeTick,
  GridLineFeatureProps,
  GridLineKind,
  GridSquareLabel,
  MetricStepM,
} from './types';

const LAT_BANDS = 'CDEFGHJKLMNPQRSTUVWX';
const MGRS_MIN_LAT = -80;
const MGRS_MAX_LAT = 84;
const MAX_LINES_PER_VIEWPORT = 120;

interface GzdCell {
  zoneNumber: number;
  bandLetter: string;
  gzd: string;
  lonMin: number;
  lonMax: number;
  latMin: number;
  latMax: number;
}

function getBandLatRange(bandIndex: number): [number, number] {
  const latMin = -80 + bandIndex * 8;
  const latMax = bandIndex === LAT_BANDS.length - 1 ? 84 : latMin + 8;
  return [latMin, latMax];
}

function getZoneCellsForBand(bandLetter: string, bandIndex: number): GzdCell[] {
  const [latMin, latMax] = getBandLatRange(bandIndex);
  const cells: GzdCell[] = [];

  for (let z = 1; z <= 60; z++) {
    let lonMin = (z - 1) * 6 - 180;
    let lonMax = lonMin + 6;

    // Wyjątek Norwegii w pasie V (56N..64N)
    if (bandLetter === 'V') {
      if (z === 31) lonMax = 3;
      else if (z === 32) lonMin = 3;
    }

    // Wyjątki Svalbardu w pasie X (72N..84N)
    if (bandLetter === 'X') {
      if (z === 32 || z === 34 || z === 36) continue;
      if (z === 31) lonMax = 9;
      else if (z === 33) {
        lonMin = 9;
        lonMax = 21;
      } else if (z === 35) {
        lonMin = 21;
        lonMax = 33;
      } else if (z === 37) {
        lonMin = 33;
        lonMax = 42;
      }
    }

    cells.push({
      zoneNumber: z,
      bandLetter,
      gzd: `${z}${bandLetter}`,
      lonMin,
      lonMax,
      latMin,
      latMax,
    });
  }
  return cells;
}

function enumerateVisibleGzdCells(bounds: GeoViewportBounds): GzdCell[] {
  const west = Math.max(-180, bounds.west);
  const east = Math.min(180, bounds.east);
  const south = Math.max(MGRS_MIN_LAT, bounds.south);
  const north = Math.min(MGRS_MAX_LAT, bounds.north);
  if (west >= east || south >= north) return [];

  const cells: GzdCell[] = [];
  for (let bi = 0; bi < LAT_BANDS.length; bi++) {
    const [bLatMin, bLatMax] = getBandLatRange(bi);
    if (bLatMax <= south || bLatMin >= north) continue;
    const bandLetter = LAT_BANDS[bi];
    for (const cell of getZoneCellsForBand(bandLetter, bi)) {
      if (cell.lonMax <= west || cell.lonMin >= east) continue;
      cells.push(cell);
    }
  }
  return cells;
}

/**
 * Siatka MGRS: granice stref GZD, linie metrowe w obrębie komórek, etykiety
 * krawędziowe (cyfry w obrębie kwadratu 100 km) oraz etykiety GZD / kwadratów
 * 100 km ("34U DV"). Port referencyjnego Horyzontu do modułu siatek Salvy.
 */
export function buildMgrsViewportGrid(params: GridBuildParams): GridBuildResult {
  const { bounds, zoom, centerLat, widthPx, heightPx, project } = params;
  const stepM: MetricStepM = selectAutoMetricStepMeters(
    zoom,
    centerLat,
    widthPx,
    heightPx
  );
  const stepLabel = formatMetricStepLabel(stepM);
  const centerLon = (bounds.west + bounds.east) / 2;
  const centerPrefix = formatMgrs(centerLat, centerLon, stepM)
    .split(' ')
    .slice(0, 2)
    .join(' ');
  const primaryZoneLabel = centerPrefix || null;

  const features: Feature<LineString, GridLineFeatureProps>[] = [];
  const rawTicks: GridEdgeTick[] = [];
  const squareLabels: GridSquareLabel[] = [];

  const visibleCells = enumerateVisibleGzdCells(bounds);
  if (visibleCells.length === 0) {
    return {
      stepM,
      stepLabel,
      primaryZoneLabel,
      geoJson: { type: 'FeatureCollection', features: [] },
      edgeTicks: [],
      squareLabels: [],
    };
  }

  // 1. Granice widocznych komórek GZD
  for (const cell of visibleCells) {
    const cLonMin = Math.max(cell.lonMin, bounds.west - 0.5);
    const cLonMax = Math.min(cell.lonMax, bounds.east + 0.5);
    const cLatMin = Math.max(cell.latMin, bounds.south - 0.5);
    const cLatMax = Math.min(cell.latMax, bounds.north + 0.5);
    if (cLonMin >= cLonMax || cLatMin >= cLatMax) continue;

    if (cell.lonMin >= bounds.west - 0.1 && cell.lonMin <= bounds.east + 0.1) {
      features.push({
        type: 'Feature',
        properties: { kind: 'gzd', axis: 'gzd', gzd: cell.gzd, label: cell.gzd },
        geometry: {
          type: 'LineString',
          coordinates: [
            [cell.lonMin, cLatMin],
            [cell.lonMin, cLatMax],
          ],
        },
      });
    }
    if (cell.latMin >= bounds.south - 0.1 && cell.latMin <= bounds.north + 0.1) {
      features.push({
        type: 'Feature',
        properties: { kind: 'gzd', axis: 'gzd', gzd: cell.gzd, label: cell.gzd },
        geometry: {
          type: 'LineString',
          coordinates: [
            [cLonMin, cell.latMin],
            [cLonMax, cell.latMin],
          ],
        },
      });
    }

    // Etykieta GZD, gdy komórka jest wystarczająco duża na ekranie
    const centerCellLon = (cLonMin + cLonMax) / 2;
    const centerCellLat = (cLatMin + cLatMax) / 2;
    const nwPx = project(cLonMin, cLatMax);
    const sePx = project(cLonMax, cLatMin);
    if (
      Math.abs(sePx.x - nwPx.x) >= 90 &&
      Math.abs(sePx.y - nwPx.y) >= 65 &&
      stepM >= 10000
    ) {
      const centerPx = project(centerCellLon, centerCellLat);
      if (
        centerPx.x > 64 &&
        centerPx.x < widthPx - 64 &&
        centerPx.y > 44 &&
        centerPx.y < heightPx - 56
      ) {
        squareLabels.push({
          id: `gzd-${cell.gzd}`,
          xPx: centerPx.x,
          yPx: centerPx.y,
          label: cell.gzd,
          kind: 'gzd',
        });
      }
    }
  }

  // 2. Linie metryczne MGRS w obrębie komórek GZD
  const safeGridCells = visibleCells.slice(0, 12);
  let totalGeneratedLines = 0;

  for (const cell of safeGridCells) {
    if (totalGeneratedLines >= MAX_LINES_PER_VIEWPORT) break;

    const lonMin = Math.max(cell.lonMin, bounds.west);
    const lonMax = Math.min(cell.lonMax, bounds.east);
    const latMin = Math.max(cell.latMin, bounds.south);
    const latMax = Math.min(cell.latMax, bounds.north);
    if (lonMin >= lonMax || latMin >= latMax) continue;

    let eMin = Infinity;
    let eMax = -Infinity;
    let nMin = Infinity;
    let nMax = -Infinity;
    const hemisphere: 'N' | 'S' =
      latMin + (latMax - latMin) / 2 >= 0 ? 'N' : 'S';

    const sampleGrid = 3;
    for (let ix = 0; ix <= sampleGrid; ix++) {
      for (let iy = 0; iy <= sampleGrid; iy++) {
        const sLon = lonMin + ((lonMax - lonMin) * ix) / sampleGrid;
        const sLat = latMin + ((latMax - latMin) * iy) / sampleGrid;
        const u = latLonToUtm(sLat, sLon, cell.zoneNumber);
        const adjustedN =
          hemisphere === 'N' && sLat < 0
            ? u.northing - 10000000
            : hemisphere === 'S' && sLat >= 0
              ? u.northing + 10000000
              : u.northing;
        if (u.easting < eMin) eMin = u.easting;
        if (u.easting > eMax) eMax = u.easting;
        if (adjustedN < nMin) nMin = adjustedN;
        if (adjustedN > nMax) nMax = adjustedN;
      }
    }

    const pad = stepM;
    const startE = Math.floor((eMin - pad) / stepM) * stepM;
    const endE = Math.ceil((eMax + pad) / stepM) * stepM;
    const startN = Math.floor((nMin - pad) / stepM) * stepM;
    const endN = Math.ceil((nMax + pad) / stepM) * stepM;

    const eCount = Math.floor((endE - startE) / stepM) + 1;
    const nCount = Math.floor((endN - startN) / stepM) + 1;

    const majorDivisor =
      stepM >= 100000 ? 100000 : stepM >= 10000 ? 100000 : stepM * 10;

    const clipSpanLon = bounds.east - bounds.west;
    const clipSpanLat = bounds.north - bounds.south;
    const viewClipBox = {
      minX: Math.max(cell.lonMin, bounds.west - clipSpanLon * 0.08),
      minY: Math.max(cell.latMin, bounds.south - clipSpanLat * 0.08),
      maxX: Math.min(cell.lonMax, bounds.east + clipSpanLon * 0.08),
      maxY: Math.min(cell.latMax, bounds.north + clipSpanLat * 0.08),
    };

    const sampleSteps = stepM >= 10000 ? 6 : 2;

    if (eCount <= 70 && totalGeneratedLines < MAX_LINES_PER_VIEWPORT) {
      for (let e = startE; e <= endE; e += stepM) {
        if (totalGeneratedLines >= MAX_LINES_PER_VIEWPORT) break;
        const rawPts: [number, number][] = [];
        for (let i = 0; i <= sampleSteps; i++) {
          const n = startN + ((endN - startN) * i) / sampleSteps;
          const geo = utmToLatLon(cell.zoneNumber, hemisphere, e, n);
          rawPts.push([geo.lon, geo.lat]);
        }
        const label = formatMgrsAxisLabel(e, stepM);
        const isMajor = Math.round(e) % majorDivisor === 0;
        const kind: GridLineKind = isMajor ? 'major' : 'minor';

        appendClippedPolyline(rawPts, viewClipBox, (coords) => {
          totalGeneratedLines++;
          features.push({
            type: 'Feature',
            properties: { kind, axis: 'easting', gzd: cell.gzd, label },
            geometry: { type: 'LineString', coordinates: coords },
          });

          const screenPts = coords.map(([lon, lat]) => project(lon, lat));
          const topX = intersectScreenPolylineWithEdge(screenPts, 'top', 4);
          if (topX !== null) {
            rawTicks.push({
              id: `t-e-${cell.gzd}-${e}`,
              side: 'top',
              posPx: topX,
              label,
              kind,
              valueM: e,
            });
          }
          const botX = intersectScreenPolylineWithEdge(
            screenPts,
            'bottom',
            heightPx - 4
          );
          if (botX !== null) {
            rawTicks.push({
              id: `b-e-${cell.gzd}-${e}`,
              side: 'bottom',
              posPx: botX,
              label,
              kind,
              valueM: e,
            });
          }
        });
      }
    }

    if (nCount <= 70 && totalGeneratedLines < MAX_LINES_PER_VIEWPORT) {
      for (let n = startN; n <= endN; n += stepM) {
        if (totalGeneratedLines >= MAX_LINES_PER_VIEWPORT) break;
        const rawPts: [number, number][] = [];
        for (let i = 0; i <= sampleSteps; i++) {
          const e = startE + ((endE - startE) * i) / sampleSteps;
          const geo = utmToLatLon(cell.zoneNumber, hemisphere, e, n);
          rawPts.push([geo.lon, geo.lat]);
        }
        const label = formatMgrsAxisLabel(n, stepM);
        const isMajor = Math.round(n) % majorDivisor === 0;
        const kind: GridLineKind = isMajor ? 'major' : 'minor';

        appendClippedPolyline(rawPts, viewClipBox, (coords) => {
          totalGeneratedLines++;
          features.push({
            type: 'Feature',
            properties: { kind, axis: 'northing', gzd: cell.gzd, label },
            geometry: { type: 'LineString', coordinates: coords },
          });

          const screenPts = coords.map(([lon, lat]) => project(lon, lat));
          const leftY = intersectScreenPolylineWithEdge(screenPts, 'left', 4);
          if (leftY !== null) {
            rawTicks.push({
              id: `l-n-${cell.gzd}-${n}`,
              side: 'left',
              posPx: leftY,
              label,
              kind,
              valueM: n,
            });
          }
          const rightY = intersectScreenPolylineWithEdge(
            screenPts,
            'right',
            widthPx - 4
          );
          if (rightY !== null) {
            rawTicks.push({
              id: `r-n-${cell.gzd}-${n}`,
              side: 'right',
              posPx: rightY,
              label,
              kind,
              valueM: n,
            });
          }
        });
      }
    }

    // 3. Etykiety kwadratów 100 km przy zoomie taktycznym (10 km / 1 km)
    if (stepM <= 10000 && stepM >= 1000 && safeGridCells.length <= 4) {
      const sqStartE = Math.floor(eMin / 100000) * 100000;
      const sqStartN = Math.floor(nMin / 100000) * 100000;
      let sqAdded = 0;
      for (let se = sqStartE; se <= eMax && sqAdded < 6; se += 100000) {
        for (let sn = sqStartN; sn <= nMax && sqAdded < 6; sn += 100000) {
          const intEMin = Math.max(se, eMin);
          const intEMax = Math.min(se + 100000, eMax);
          const intNMin = Math.max(sn, nMin);
          const intNMax = Math.min(sn + 100000, nMax);
          if (intEMin >= intEMax || intNMin >= intNMax) continue;
          const midE = (intEMin + intEMax) / 2;
          const midN = (intNMin + intNMax) / 2;
          const geo = utmToLatLon(cell.zoneNumber, hemisphere, midE, midN);
          if (
            geo.lon >= viewClipBox.minX &&
            geo.lon <= viewClipBox.maxX &&
            geo.lat >= viewClipBox.minY &&
            geo.lat <= viewClipBox.maxY
          ) {
            const px = project(geo.lon, geo.lat);
            if (
              px.x > 70 &&
              px.x < widthPx - 70 &&
              px.y > 46 &&
              px.y < heightPx - 64
            ) {
              const sqId = get100kSquareId(cell.zoneNumber, se + 10, sn + 10);
              squareLabels.push({
                id: `sq-${cell.gzd}-${sqId}-${se}-${sn}`,
                xPx: px.x,
                yPx: px.y,
                label: `${cell.gzd} ${sqId}`,
                kind: 'square',
              });
              sqAdded++;
            }
          }
        }
      }
    }
  }

  return {
    stepM,
    stepLabel,
    primaryZoneLabel,
    geoJson: { type: 'FeatureCollection', features },
    edgeTicks: filterEdgeTicks(rawTicks, widthPx, heightPx, 56, 28),
    squareLabels,
  };
}
