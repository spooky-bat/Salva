import { useEffect, useRef, useState } from 'react';
import type {
  Feature,
  FeatureCollection,
  LineString,
  Point,
} from 'geojson';
import { t } from '@/lib/i18n';
import {
  azimuthDeg,
  destinationPoint,
  distanceM,
  type LatLon,
} from '@/lib/geo/geometry';
import { degToNatoMils, normalizeNatoMils } from '@/lib/geo/azimuth';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import {
  EMPTY_FC,
  addLayerIfMissing,
  getViewport,
  onMapViewChange,
  removeLayer,
  removeSource,
  upsertGeoJsonSource,
  type MapLayerSpec,
} from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  clearCursorSession,
  setCursorAnchorOverride,
  setCursorAzimuthOverride,
  setCursorSession,
} from '@/lib/contracts/cursor';
import {
  setCursorObserverProbe,
  setObserverAnchorHandler,
  setObserverAzimuthHandler,
  setObserverAzimuthMenuProbe,
  type CursorObserverInfo,
} from '@/lib/contracts/contextMenu';
import { useObserversStore } from './store';

const SOURCE_ID = 'salva-observers';
const SESSION_AZIMUTH = 'observers-azimuth';
const ACTIVE_COLOR = '#67b8cc';
const INACTIVE_COLOR = '#8c8c8c';
const RAY_LENGTH_M = 50000;
/** Średnica kompasu wokół obserwatora = 25% wysokości okna (promień 12,5%). */
const COMPASS_DIAMETER_RATIO = 0.25;
const PROBE_RADIUS_PX = 16;
/** Siatka naprowadzania: 1 km × 1 km (±500 m), komórki i etykiety co 100 m. */
const GRID_HALF_M = 500;
const GRID_STEP_M = 100;

/** Punkt w lokalnym układzie obserwatora: w przód wzdłuż azymutu (+ = dalej od obserwatora) i w lewo. */
function localPoint(
  center: LatLon,
  bearingDeg: number,
  forwardM: number,
  leftM: number
): LatLon {
  const br = (bearingDeg * Math.PI) / 180;
  const fE = Math.sin(br);
  const fN = Math.cos(br);
  const lE = -Math.cos(br);
  const lN = Math.sin(br);
  const east = fE * forwardM + lE * leftM;
  const north = fN * forwardM + lN * leftM;
  const latRad = (center.lat * Math.PI) / 180;
  return {
    lat: center.lat + north / 111320,
    lon: center.lon + east / (111320 * Math.max(0.15, Math.cos(latRad))),
  };
}

type GridFeature = Feature<LineString, ObserverFeatureProps>;

/** Dodaje obróconą siatkę naprowadzania 1 km × 1 km (komórki 100 m). */
function appendGridFeatures(
  features: GridFeature[],
  center: LatLon,
  bearingDeg: number,
  color: string,
  opacityScale: number
): void {
  for (
    let offset = -GRID_HALF_M;
    offset <= GRID_HALF_M;
    offset += GRID_STEP_M
  ) {
    const isAxis = offset === 0;
    const a1 = localPoint(center, bearingDeg, -GRID_HALF_M, offset);
    const a2 = localPoint(center, bearingDeg, GRID_HALF_M, offset);
    features.push({
      type: 'Feature',
      properties: {
        kind: 'grid-line',
        active: true,
        color,
        opacity: (isAxis ? 0.8 : 0.32) * opacityScale,
        width: isAxis ? 1.4 : 0.8,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [a1.lon, a1.lat],
          [a2.lon, a2.lat],
        ],
      },
    });
    const b1 = localPoint(center, bearingDeg, offset, -GRID_HALF_M);
    const b2 = localPoint(center, bearingDeg, offset, GRID_HALF_M);
    features.push({
      type: 'Feature',
      properties: {
        kind: 'grid-line',
        active: true,
        color,
        opacity: (isAxis ? 0.8 : 0.32) * opacityScale,
        width: isAxis ? 1.4 : 0.8,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [b1.lon, b1.lat],
          [b2.lon, b2.lat],
        ],
      },
    });
  }
}

type ObserverFeatureProps = {
  kind: string;
  active: boolean;
  color?: string;
  opacity?: number;
  width?: number;
};

const LAYERS: MapLayerSpec[] = [
  {
    id: 'salva-observers-ring',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'observer-ring'],
    paint: {
      'circle-radius': 11,
      'circle-color': 'rgba(0, 0, 0, 0)',
      'circle-opacity': 0,
      'circle-stroke-color': ACTIVE_COLOR,
      'circle-stroke-width': 1.5,
      'circle-stroke-opacity': 0.9,
    },
  },
  {
    id: 'salva-observers-dot',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'observer-dot'],
    paint: {
      'circle-radius': ['case', ['get', 'active'], 6, 4],
      'circle-color': ['case', ['get', 'active'], ACTIVE_COLOR, INACTIVE_COLOR],
      'circle-opacity': ['case', ['get', 'active'], 1, 0.55],
      'circle-stroke-color': '#0a0a0a',
      'circle-stroke-width': 2,
      'circle-stroke-opacity': ['case', ['get', 'active'], 1, 0.6],
    },
  },
  {
    id: 'salva-observers-azimuth-saved',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'azimuth-saved'],
    paint: {
      'line-color': ['get', 'color'],
      'line-opacity': ['get', 'opacity'],
      'line-width': ['get', 'width'],
    },
  },
  {
    id: 'salva-observers-grid-line',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'grid-line'],
    paint: {
      'line-color': ['get', 'color'],
      'line-opacity': ['get', 'opacity'],
      'line-width': ['get', 'width'],
    },
  },
  {
    id: 'salva-observers-azimuth-active',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'azimuth-active'],
    paint: {
      'line-color': ACTIVE_COLOR,
      'line-opacity': 0.95,
      'line-width': 2,
    },
  },
];

/**
 * Nakładka mapy modułu „Obserwatorzy”: punkty obserwatorów (aktywny wyróżniony),
 * zapisane półproste azymutu, a podczas wyznaczania — kątomierz wokół
 * obserwatora (promień 200 m) i obracająca się półprosta od obserwatora przez
 * środek mapy (celownik). Rejestruje też sprawdzanie „celownik nad obserwatorem”
 * oraz akcję „Azymut obserwacji” z menu kontekstowego.
 */
export function ObserversOverlay() {
  const ready = useMapRuntime((s) => s.ready);
  const center = useMapRuntime((s) => s.center);
  const observers = useObserversStore((s) => s.observers);
  const activeId = useObserversStore((s) => s.activeId);
  const pendingAdd = useObserversStore((s) => s.pendingAdd);
  const azimuthMode = useObserversStore((s) => s.azimuthMode);
  const azimuthObserverId = azimuthMode?.observerId ?? null;
  const manualAzimuthDeg = azimuthMode?.manualDeg ?? null;
  const manualDistanceM = azimuthMode?.manualDistanceM ?? null;
  const anchorToObserver = azimuthMode?.anchorToObserver ?? false;
  const azimuthMils = useAppearanceStore((s) => s.azimuthMils);
  const fireModeActive = useFireModeStore((s) => s.active);
  const [viewVersion, setViewVersion] = useState(0);
  const prevCenterRef = useRef(center);

  // Wejście w tryb Ostrzał przerywa niedokończony tryb obserwatora
  // (dodawanie obserwatora / wyznaczanie azymutu i odległości) — bez
  // pozostawiania artefaktów na mapie (kompas, siatka, pasek).
  useEffect(() => {
    if (!fireModeActive) return;
    const state = useObserversStore.getState();
    if (state.azimuthMode) state.cancelAzimuth();
    if (state.pendingAdd) state.cancelAddObserver();
  }, [fireModeActive]);

  const activeAzimuthObserver = azimuthObserverId
    ? observers.find((o) => o.id === azimuthObserverId)
    : undefined;
  let guidanceBearing: number | null = null;
  let guidanceDistanceM: number | null = null;
  let guidanceCenter: LatLon | null = null;
  if (activeAzimuthObserver && center) {
    guidanceBearing =
      manualAzimuthDeg ?? azimuthDeg(activeAzimuthObserver, center);
    guidanceDistanceM =
      manualDistanceM ?? distanceM(activeAzimuthObserver, center);
    guidanceCenter =
      manualAzimuthDeg === null && manualDistanceM === null
        ? center
        : destinationPoint(
            activeAzimuthObserver,
            guidanceBearing,
            guidanceDistanceM
          );
    // Oś podłużna siatki = dokładnie kierunek obserwator→środek siatki
    // (współbieżna z półprostą azymutu).
    if (guidanceCenter && (guidanceDistanceM ?? 0) > 0.01) {
      guidanceBearing = azimuthDeg(activeAzimuthObserver, guidanceCenter);
    }
  }

  // Przeliczenie etykiet kątomierza przy ruchu/zoom mapy.
  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    const bump = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        setViewVersion((v) => v + 1);
      });
    };
    const unsubscribe = onMapViewChange(bump);
    window.addEventListener('resize', bump);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      unsubscribe();
      window.removeEventListener('resize', bump);
    };
  }, [ready]);

  useEffect(() => {
    setCursorObserverProbe((): CursorObserverInfo | null => {
      const { observers: list } = useObserversStore.getState();
      if (list.length === 0) return null;
      const viewport = getViewport();
      if (!viewport) return null;
      const cx = viewport.widthPx / 2;
      const cy = viewport.heightPx / 2;
      let best: CursorObserverInfo | null = null;
      let bestDist = PROBE_RADIUS_PX;
      for (const observer of list) {
        const p = viewport.project(observer.lon, observer.lat);
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d <= bestDist) {
          bestDist = d;
          best = { id: observer.id, name: observer.name };
        }
      }
      return best;
    });
    setObserverAzimuthHandler((observerId) => {
      useObserversStore.getState().startAzimuth(observerId);
    });
    setObserverAzimuthMenuProbe(() => {
      const mode = useObserversStore.getState().azimuthMode;
      return mode
        ? {
            observerId: mode.observerId,
            anchorToObserver: mode.anchorToObserver,
          }
        : null;
    });
    setObserverAnchorHandler((enabled) => {
      useObserversStore.getState().setAnchorToObserver(enabled);
    });
    return () => {
      setCursorObserverProbe(null);
      setObserverAzimuthHandler(null);
      setObserverAzimuthMenuProbe(null);
      setObserverAnchorHandler(null);
    };
  }, []);

  // Celowanie 3D z kotwicą w pozycji obserwatora (przełączane z menu v3).
  useEffect(() => {
    if (!azimuthObserverId || !anchorToObserver || !activeAzimuthObserver) {
      setCursorAnchorOverride(null);
      return;
    }
    setCursorAnchorOverride({
      lat: activeAzimuthObserver.lat,
      lon: activeAzimuthObserver.lon,
      offsetYRatio: 0.2,
    });
    return () => setCursorAnchorOverride(null);
  }, [
    azimuthObserverId,
    anchorToObserver,
    activeAzimuthObserver?.lat,
    activeAzimuthObserver?.lon,
  ]);

  useEffect(() => {
    if (!pendingAdd) {
      clearCursorSession('observers-add');
      return;
    }
    setCursorSession(
      'observers-add',
      (lat, lon) => {
        useObserversStore.getState().addObserver(lat, lon);
        return true;
      },
      {
        hint: t('observers.pickHint'),
        onCancel: () => useObserversStore.getState().cancelAddObserver(),
      }
    );
    return () => clearCursorSession('observers-add');
  }, [pendingAdd]);

  useEffect(() => {
    if (!azimuthObserverId) {
      clearCursorSession(SESSION_AZIMUTH);
      return;
    }
    if (
      !useObserversStore
        .getState()
        .observers.some((o) => o.id === azimuthObserverId)
    ) {
      useObserversStore.getState().cancelAzimuth();
      return;
    }
    setCursorSession(
      SESSION_AZIMUTH,
      (lat, lon) => {
        const state = useObserversStore.getState();
        const observer = state.observers.find(
          (o) => o.id === azimuthObserverId
        );
        if (!observer) return false;
        const mode = state.azimuthMode;
        const az = mode?.manualDeg ?? azimuthDeg(observer, { lat, lon });
        const dist =
          mode?.manualDistanceM ??
          distanceM(observer, { lat, lon });
        state.confirmAzimuth(azimuthObserverId, az, Math.round(dist));
        return true;
      },
      {
        hint: t('observers.azimuthHint'),
        onCancel: () => useObserversStore.getState().cancelAzimuth(),
      }
    );
    return () => clearCursorSession(SESSION_AZIMUTH);
  }, [azimuthObserverId]);

  // Główna skala azymutu pokazuje bieżący azymut obserwator→celownik na czas
  // wyznaczania azymutu; po zakończeniu wraca do kierunku mapy.
  useEffect(() => {
    if (!azimuthObserverId) {
      setCursorAzimuthOverride(null);
      return;
    }
    return () => setCursorAzimuthOverride(null);
  }, [azimuthObserverId]);

  useEffect(() => {
    const prev = prevCenterRef.current;
    prevCenterRef.current = center;
    if (!azimuthObserverId || !center) return;
    const state = useObserversStore.getState();
    const mode = state.azimuthMode;
    if (!mode) return;
    // Ręczny podgląd (np. start od zapisanego azymutu) obowiązuje do chwili
    // przesunięcia mapy — wtedy wracamy do podglądu z celownika.
    const moved =
      prev !== null &&
      center !== null &&
      (Math.abs(prev.lat - center.lat) > 1e-9 ||
        Math.abs(prev.lon - center.lon) > 1e-9);
    // Przesunięcie mapy wraca do wyznaczania azymutu i odległości celownikiem
    // (czyści ręczne podglądy azymutu i odległości).
    if (moved) {
      if (mode.manualDeg !== null) state.setManualAzimuth(null);
      if (mode.manualDistanceM !== null) state.setManualDistance(null);
    }
    const observer = state.observers.find(
      (o) => o.id === azimuthObserverId
    );
    if (observer) {
      const manual =
        useObserversStore.getState().azimuthMode?.manualDeg ?? null;
      setCursorAzimuthOverride(manual ?? azimuthDeg(observer, center));
    }
  }, [
    azimuthObserverId,
    center,
    observers,
    manualAzimuthDeg,
    manualDistanceM,
  ]);

  useEffect(() => {
    if (!ready) return;
    upsertGeoJsonSource(SOURCE_ID, EMPTY_FC);
    for (const layer of LAYERS) addLayerIfMissing(layer);
    return () => {
      for (const layer of LAYERS) removeLayer(layer.id);
      removeSource(SOURCE_ID);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const features: Array<
      Feature<Point | LineString, ObserverFeatureProps>
    > = [];
    const gridFeatures: GridFeature[] = [];

    for (const observer of observers) {
      const active = observer.id === activeId;
      const coordinates: [number, number] = [observer.lon, observer.lat];
      features.push({
        type: 'Feature',
        properties: { kind: 'observer-dot', active },
        geometry: { type: 'Point', coordinates },
      });
      if (active) {
        features.push({
          type: 'Feature',
          properties: { kind: 'observer-ring', active },
          geometry: { type: 'Point', coordinates },
        });
      }

      // Zapisana półprosta azymutu obserwacji.
      if (
        typeof observer.azimuthDeg === 'number' &&
        observer.id !== azimuthObserverId
      ) {
        const end = destinationPoint(
          observer,
          observer.azimuthDeg,
          RAY_LENGTH_M
        );
        features.push({
          type: 'Feature',
          properties: {
            kind: 'azimuth-saved',
            active,
            color: active ? ACTIVE_COLOR : INACTIVE_COLOR,
            opacity: active ? 0.8 : 0.35,
            width: active ? 1.6 : 1.2,
          },
          geometry: {
            type: 'LineString',
            coordinates: [
              [observer.lon, observer.lat],
              [end.lon, end.lat],
            ],
          },
        });

        // Zapisana siatka naprowadzania pozostaje na mapie po zatwierdzeniu.
        const savedCenter = destinationPoint(
          observer,
          observer.azimuthDeg,
          observer.distanceM ?? 0
        );
        appendGridFeatures(
          gridFeatures,
          savedCenter,
          observer.azimuthDeg,
          active ? ACTIVE_COLOR : INACTIVE_COLOR,
          active ? 0.9 : 0.35
        );
      }
    }

    // Podgląd wyznaczania azymutu: półprosta od obserwatora przez punkt celu
    // (środek siatki) + obrócona siatka naprowadzania 1 km × 1 km wokół punktu
    // celu (komórki 100 m, osie wzdłuż azymutu i prostopadle).
    if (
      activeAzimuthObserver &&
      guidanceBearing !== null &&
      guidanceCenter
    ) {
      const end = destinationPoint(
        activeAzimuthObserver,
        guidanceBearing,
        RAY_LENGTH_M
      );
      // Półprosta jawnie przechodzi przez środek siatki (obserwator → środek → daleko).
      features.push({
        type: 'Feature',
        properties: { kind: 'azimuth-active', active: true },
        geometry: {
          type: 'LineString',
          coordinates: [
            [activeAzimuthObserver.lon, activeAzimuthObserver.lat],
            [guidanceCenter.lon, guidanceCenter.lat],
            [end.lon, end.lat],
          ],
        },
      });

      appendGridFeatures(
        gridFeatures,
        guidanceCenter,
        guidanceBearing,
        ACTIVE_COLOR,
        1
      );
    }

    features.push(...gridFeatures);
    const fc: FeatureCollection<
      Point | LineString,
      ObserverFeatureProps
    > = { type: 'FeatureCollection', features };
    upsertGeoJsonSource(SOURCE_ID, fc);
  }, [
    ready,
    observers,
    activeId,
    activeAzimuthObserver,
    azimuthObserverId,
    center,
    manualAzimuthDeg,
    manualDistanceM,
    guidanceBearing,
    guidanceCenter,
  ]);

  void viewVersion;
  if (!ready) return null;
  const viewport = getViewport();
  if (!viewport) return null;

  // Kompas/kątomierz (tylko w trybie wyznaczania azymutu): stała średnica 25%
  // wysokości okna, wyśrodkowany na rzutowanej pozycji obserwatora.
  let compass: {
    centerPx: { x: number; y: number };
    radiusPx: number;
    labelFontPx: number;
    ringPath: string;
    ticks: Array<{
      deg: number;
      major: boolean;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }>;
    labels: Array<{ deg: number; text: string; x: number; y: number }>;
  } | null = null;
  if (activeAzimuthObserver) {
    const centerPx = viewport.project(
      activeAzimuthObserver.lon,
      activeAzimuthObserver.lat
    );
    const radiusPx =
      (Math.max(1, window.innerHeight) * COMPASS_DIAMETER_RATIO) / 2;
    // Promień w metrach taki, by w rzucie z góry (pitch 0) miał średnicę 25%
    // wysokości okna; w widoku 3D/izometrycznym punkty są rzutowane z
    // płaszczyzny mapy, więc kątomierz leży na mapie (elipsa w perspektywie).
    const latRad = (activeAzimuthObserver.lat * Math.PI) / 180;
    const mpp =
      (40075016.686 * Math.max(0.15, Math.cos(latRad))) /
      (512 * Math.pow(2, viewport.zoom));
    const radiusM = radiusPx * mpp;
    const labelRadiusPx = Math.max(radiusPx * 0.58, radiusPx - 26);
    const labelFontPx = radiusPx < 60 ? 8 : radiusPx < 90 ? 10 : 11;
    const labelRadiusM = labelRadiusPx * mpp;

    const ringPoints = Array.from({ length: 73 }, (_, i) => {
      const pt = destinationPoint(
        activeAzimuthObserver,
        i * 5,
        radiusM
      );
      const px = viewport.project(pt.lon, pt.lat);
      return `${px.x.toFixed(1)} ${px.y.toFixed(1)}`;
    });
    const ringPath = `M ${ringPoints.join(' L ')} Z`;

    const ticks = Array.from({ length: 24 }, (_, i) => {
      const deg = i * 15;
      const major = deg % 45 === 0;
      const tickLenPx = major
        ? Math.max(9, radiusPx * 0.16)
        : Math.max(5, radiusPx * 0.08);
      const inner = destinationPoint(
        activeAzimuthObserver,
        deg,
        radiusM
      );
      const outer = destinationPoint(
        activeAzimuthObserver,
        deg,
        radiusM + tickLenPx * mpp
      );
      const a = viewport.project(inner.lon, inner.lat);
      const b = viewport.project(outer.lon, outer.lat);
      return {
        deg,
        major,
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
      };
    });
    const labels = Array.from({ length: 8 }, (_, i) => {
      const deg = i * 45;
      const pt = destinationPoint(
        activeAzimuthObserver,
        deg,
        labelRadiusM
      );
      const px = viewport.project(pt.lon, pt.lat);
      const text = azimuthMils
        ? String(normalizeNatoMils(degToNatoMils(deg)))
        : `${deg}°`;
      return {
        deg,
        text,
        x: px.x,
        y: px.y,
      };
    });
    compass = {
      centerPx,
      radiusPx,
      labelFontPx,
      ringPath,
      ticks,
      labels,
    };
  }

  // Etykiety siatki naprowadzania: podczas wyznaczania azymutu albo po
  // zatwierdzeniu (zapisana siatka aktywnego obserwatora).
  let labelCenter: LatLon | null = guidanceCenter;
  let labelBearing: number | null = guidanceBearing;
  if (!labelCenter || labelBearing === null) {
    const savedActive = observers.find(
      (o) => o.id === activeId && typeof o.azimuthDeg === 'number'
    );
    if (savedActive && typeof savedActive.azimuthDeg === 'number') {
      labelBearing = savedActive.azimuthDeg;
      labelCenter = destinationPoint(
        savedActive,
        savedActive.azimuthDeg,
        savedActive.distanceM ?? 0
      );
    }
  }

  const gridLabels: Array<{
    key: string;
    text: string;
    x: number;
    y: number;
  }> = [];
  const gridDirLabels: Array<{
    key: string;
    text: string;
    x: number;
    y: number;
  }> = [];
  if (labelCenter && labelBearing !== null) {
    const p0 = viewport.project(labelCenter.lon, labelCenter.lat);
    const stepPoint = localPoint(
      labelCenter,
      labelBearing,
      GRID_STEP_M,
      0
    );
    const p1 = viewport.project(stepPoint.lon, stepPoint.lat);
    const spacingPx = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (spacingPx >= 14) {
      const add = (dir: string, fwd: number, left: number) => {
        const pt = localPoint(labelCenter as LatLon, labelBearing as number, fwd, left);
        const px = viewport.project(pt.lon, pt.lat);
        const isVerticalAxis = left === 0;
        gridLabels.push({
          key: `${dir}-${fwd}-${left}`,
          text: String(Math.abs(fwd || left)),
          x: px.x + (isVerticalAxis ? 9 : 0),
          y: px.y + (isVerticalAxis ? 0 : -9),
        });
      };
      for (let d = GRID_STEP_M; d <= GRID_HALF_M; d += GRID_STEP_M) {
        add('up', d, 0);
        add('down', -d, 0);
        add('left', 0, d);
        add('right', 0, -d);
      }

      // Oznaczenia kierunkowe na brzegach osi siatki (perspektywa obserwatora).
      const dirOffsetM = GRID_HALF_M + 90;
      const addDir = (
        key: 'up' | 'down' | 'left' | 'right',
        fwd: number,
        left: number
      ) => {
        const pt = localPoint(
          labelCenter as LatLon,
          labelBearing as number,
          fwd,
          left
        );
        const px = viewport.project(pt.lon, pt.lat);
        const text =
          key === 'up'
            ? t('observers.dirUp')
            : key === 'down'
              ? t('observers.dirDown')
              : key === 'left'
                ? t('observers.dirLeft')
                : t('observers.dirRight');
        gridDirLabels.push({ key, text, x: px.x, y: px.y });
      };
      addDir('up', dirOffsetM, 0);
      addDir('down', -dirOffsetM, 0);
      addDir('left', 0, dirOffsetM);
      addDir('right', 0, -dirOffsetM);
    }
  }

  // Etykiety obserwatorów na mapie: „FO” + nazwa z listy (domyślnie numer).
  const observerLabels = observers.map((observer) => {
    const px = viewport.project(observer.lon, observer.lat);
    const active = observer.id === activeId;
    return {
      id: observer.id,
      active,
      text: `FO ${observer.name ?? observer.seq}`,
      x: px.x,
      y: px.y - 15,
    };
  });

  if (
    !compass &&
    gridLabels.length === 0 &&
    gridDirLabels.length === 0 &&
    observerLabels.length === 0
  ) {
    return null;
  }

  return (
    <div
      data-observers-protractor-labels
      className="pointer-events-none absolute inset-0 z-20 select-none"
      aria-hidden="true"
    >
      {observerLabels.map((label) => (
        <span
          key={`obs-${label.id}`}
          data-observer-map-label={label.id}
          className={`absolute whitespace-nowrap px-1 font-mono text-[9px] font-semibold leading-[12px] tracking-[0.03em] ${
            label.active
              ? 'bg-[var(--surface-primary)]/85 text-[#67b8cc]'
              : 'bg-[var(--surface-primary)]/75 text-[#8c8c8c]'
          }`}
          style={{
            left: `${label.x}px`,
            top: `${label.y}px`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          {label.text}
        </span>
      ))}
      {compass && (
        <div data-observers-compass className="absolute inset-0">
          <svg className="absolute inset-0 h-full w-full overflow-visible">
            <path
              d={compass.ringPath}
              fill="none"
              stroke={ACTIVE_COLOR}
              strokeOpacity={0.85}
              strokeWidth={1.3}
            />
            {compass.ticks.map((tick) => (
              <line
                key={tick.deg}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
                stroke={ACTIVE_COLOR}
                strokeOpacity={tick.major ? 0.9 : 0.65}
                strokeWidth={tick.major ? 1.3 : 1}
              />
            ))}
          </svg>
          {compass.labels.map((label) => (
            <span
              key={label.deg}
              className="absolute whitespace-nowrap bg-[var(--surface-primary)]/85 px-1 font-mono font-medium tabular-nums text-[#67b8cc]"
              style={{
                left: `${label.x}px`,
                top: `${label.y}px`,
                transform: 'translate(-50%, -50%)',
                fontSize: `${compass.labelFontPx}px`,
                lineHeight: `${compass.labelFontPx + 4}px`,
              }}
            >
              {label.text}
            </span>
          ))}
        </div>
      )}
      {gridLabels.map((label) => (
        <span
          key={label.key}
          data-observers-grid-label
          className="absolute whitespace-nowrap bg-[var(--surface-primary)]/80 px-1 font-mono text-[9px] leading-[12px] tabular-nums text-[#67b8cc]"
          style={{
            left: `${label.x}px`,
            top: `${label.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {label.text}
        </span>
      ))}
      {gridDirLabels.map((label) => (
        <span
          key={label.key}
          data-observers-grid-direction={label.key}
          className="absolute whitespace-nowrap bg-[var(--surface-primary)]/85 px-1.5 font-mono text-[10px] font-semibold leading-[14px] tracking-[0.08em] text-[#67b8cc]"
          style={{
            left: `${label.x}px`,
            top: `${label.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {label.text}
        </span>
      ))}
    </div>
  );
}
