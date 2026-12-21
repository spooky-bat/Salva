import { getMgrsPrecisionDigits } from '@/lib/geo/coords';
import type { GridEdgeTick, MetricStepM } from './types';

/**
 * Pomocnicza geometria ekranowa siatek (przeniesiona z referencyjnego Horyzontu
 * jako samodzielna kopia w module siatek Salvy).
 */

export interface GeoClipRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Liang-Barsky: przycina odcinek ekranowy do prostokąta. */
export function clipSegmentToRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): [number, number, number, number] | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;

  const checks: [number, number][] = [
    [-dx, x0 - minX],
    [dx, maxX - x0],
    [-dy, y0 - minY],
    [dy, maxY - y0],
  ];

  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
}

export function appendClippedPolyline(
  rawPoints: [number, number][],
  clipBox: GeoClipRect,
  onSegment: (coords: [number, number][]) => void
): void {
  let currentRun: [number, number][] = [];

  for (let i = 0; i < rawPoints.length - 1; i++) {
    const [ax, ay] = rawPoints[i];
    const [bx, by] = rawPoints[i + 1];
    const clipped = clipSegmentToRect(
      ax,
      ay,
      bx,
      by,
      clipBox.minX,
      clipBox.minY,
      clipBox.maxX,
      clipBox.maxY
    );
    if (!clipped) {
      if (currentRun.length >= 2) onSegment(currentRun);
      currentRun = [];
      continue;
    }
    const [cx0, cy0, cx1, cy1] = clipped;
    if (currentRun.length === 0) {
      currentRun.push([cx0, cy0], [cx1, cy1]);
    } else {
      const last = currentRun[currentRun.length - 1];
      if (
        Math.abs(last[0] - cx0) < 1e-8 &&
        Math.abs(last[1] - cy0) < 1e-8
      ) {
        currentRun.push([cx1, cy1]);
      } else {
        if (currentRun.length >= 2) onSegment(currentRun);
        currentRun = [
          [cx0, cy0],
          [cx1, cy1],
        ];
      }
    }
  }

  if (currentRun.length >= 2) onSegment(currentRun);
}

export function intersectScreenPolylineWithEdge(
  pts: Array<{ x: number; y: number }>,
  edge: 'top' | 'bottom' | 'left' | 'right',
  coordValue: number
): number | null {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (edge === 'top' || edge === 'bottom') {
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      if (
        coordValue >= minY &&
        coordValue <= maxY &&
        Math.abs(b.y - a.y) > 0.01
      ) {
        const t = (coordValue - a.y) / (b.y - a.y);
        if (t >= 0 && t <= 1) return a.x + t * (b.x - a.x);
      }
    } else {
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      if (
        coordValue >= minX &&
        coordValue <= maxX &&
        Math.abs(b.x - a.x) > 0.01
      ) {
        const t = (coordValue - a.x) / (b.x - a.x);
        if (t >= 0 && t <= 1) return a.y + t * (b.y - a.y);
      }
    }
  }
  return null;
}

/**
 * Rozmieszcza etykiety na krawędziach z odstępami i marginesami UI Salvy:
 * lewy pasek modułów (54 px), HUD w lewym górnym rogu, atrybucja i przyciski
 * mapy w prawym dolnym rogu.
 */
export function filterEdgeTicks(
  rawTicks: GridEdgeTick[],
  widthPx: number,
  heightPx: number,
  minGapHorizontalPx = 66,
  minGapVerticalPx = 28
): GridEdgeTick[] {
  const out: GridEdgeTick[] = [];
  const sides: Array<'top' | 'bottom' | 'left' | 'right'> = [
    'top',
    'bottom',
    'left',
    'right',
  ];

  for (const side of sides) {
    const isHorizontal = side === 'top' || side === 'bottom';
    let minPos: number;
    let maxPos: number;
    if (side === 'top') {
      minPos = 64;
      maxPos = Math.max(minPos, widthPx - 16);
    } else if (side === 'bottom') {
      minPos = 64;
      maxPos = Math.max(minPos, widthPx - 196);
    } else if (side === 'left') {
      minPos = 104;
      maxPos = Math.max(minPos, heightPx - 56);
    } else {
      minPos = 104;
      maxPos = Math.max(minPos, heightPx - 176);
    }
    const minGapPx = isHorizontal ? minGapHorizontalPx : minGapVerticalPx;

    const candidates = rawTicks
      .filter((t) => t.side === side && t.posPx >= minPos && t.posPx <= maxPos)
      .sort((a, b) => a.posPx - b.posPx);

    let lastPos = -Infinity;
    for (const cand of candidates) {
      if (cand.posPx - lastPos >= minGapPx) {
        out.push(cand);
        lastPos = cand.posPx;
      }
    }
  }

  return out;
}

/* ---------- Dobór kroku i formaty etykiet ---------- */

const WGS84_STEPS_DESC: readonly number[] = [
  30, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001,
  0.0005, 0.0002, 0.0001, 0.00005, 0.00001,
];

/** Dobiera krok siatki geograficznej na podstawie zoomu i szerokości geograficznej. */
export function selectAutoWgs84StepDeg(zoom: number, centerLat: number): number {
  const lonDegPerPx = 360 / (256 * Math.pow(2, zoom));
  const cosLat = Math.max(0.15, Math.cos((centerLat * Math.PI) / 180));
  const latDegPerPx = lonDegPerPx * cosLat;

  if (0.00001 / latDegPerPx >= 24) return 0.00001;

  for (let i = WGS84_STEPS_DESC.length - 2; i >= 0; i--) {
    const step = WGS84_STEPS_DESC[i];
    if (step / lonDegPerPx >= 56 && step / latDegPerPx >= 42) return step;
  }
  return 30;
}

export function getWgs84StepDecimals(stepDeg: number): number {
  if (stepDeg >= 1) return 0;
  if (stepDeg >= 0.1) return 1;
  if (stepDeg >= 0.01) return 2;
  if (stepDeg >= 0.001) return 3;
  if (stepDeg >= 0.0001) return 4;
  return 5;
}

export function formatWgs84StepLabel(stepDeg: number): string {
  return `${stepDeg.toFixed(getWgs84StepDecimals(stepDeg))}°`;
}

export function formatWgs84AxisTick(
  val: number,
  axis: 'lat' | 'lon',
  decimals: number
): string {
  const clean = Math.abs(val) < 1e-9 ? 0 : val;
  const suffix =
    clean === 0
      ? ''
      : axis === 'lat'
        ? clean > 0
          ? 'N'
          : 'S'
        : clean > 0
          ? 'E'
          : 'W';
  return `${Math.abs(clean).toFixed(decimals)}°${suffix}`;
}

/**
 * Dobiera krok siatki metrycznej (MGRS/UTM) na podstawie zoomu i wymiarów
 * obszaru mapy. Kolejny, 10× drobniejszy krok (np. 100 m po 1 km) pojawia się,
 * gdy komórka bieżącego kroku zajmuje ≥ 90% krótszego boku mapy
 * (`GRID_FINER_STEP_SCREEN_RATIO`). Dzięki temu na telefonie drobna siatka
 * włącza się wcześniej niż przy starym progu 44 px.
 */
export const GRID_FINER_STEP_SCREEN_RATIO = 0.9;

export function selectAutoMetricStepMeters(
  zoom: number,
  centerLat: number,
  widthPx: number,
  heightPx: number
): MetricStepM {
  const safeLatRad = Math.max(-80, Math.min(84, centerLat)) * (Math.PI / 180);
  // MapLibre GL używa kafli 512 px (świat = 512 * 2^zoom px), więc metrów na
  // piksel CSS to 40075016.686 * cos(lat) / (512 * 2^zoom) = 78271.51584 * cos(lat) / 2^zoom.
  const mpp =
    (78271.51584 * Math.max(0.15, Math.cos(safeLatRad))) /
    Math.pow(2, zoom);
  const minSidePx =
    Number.isFinite(widthPx) && Number.isFinite(heightPx) && widthPx > 0 && heightPx > 0
      ? Math.min(widthPx, heightPx)
      : 390;
  // Przejście na krok S następuje, gdy komórka 10×S ma ≥ 90% krótszego boku:
  // S / mpp ≥ (0.9 * minSidePx) / 10.
  const minStepPx = (GRID_FINER_STEP_SCREEN_RATIO * minSidePx) / 10;

  for (const step of [1, 10, 100, 1000, 10000, 100000] as const) {
    if (step / mpp >= minStepPx) return step;
  }
  return 100000;
}

export function formatMetricStepLabel(stepM: number): string {
  return stepM >= 1000 ? `${stepM / 1000} km` : `${stepM} m`;
}

/** Etykieta linii UTM: pełne metry (np. 494000). */
export function formatUtmAxisLabel(valueM: number): string {
  return String(Math.round(valueM));
}

/**
 * Etykieta linii MGRS: przy kroku 100 km podaje kilometry, inaczej ostatnie
 * cyfry w obrębie kwadratu 100 km (np. "94" dla easting 494000 przy kroku 1 km).
 */
export function formatMgrsAxisLabel(valueM: number, stepM: MetricStepM): string {
  if (stepM === 100000) {
    return `${Math.round(valueM / 1000)}km`;
  }
  const digits = getMgrsPrecisionDigits(stepM);
  const mod = ((Math.round(valueM) % 100000) + 100000) % 100000;
  const scaled = Math.floor(mod / stepM) % Math.pow(10, digits);
  return String(scaled).padStart(digits, '0');
}
