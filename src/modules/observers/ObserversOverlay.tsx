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
  setCursorAzimuthOverride,
  setCursorSession,
} from '@/lib/contracts/cursor';
import {
  setCursorObserverProbe,
  setObserverAzimuthHandler,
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
  const azimuthMils = useAppearanceStore((s) => s.azimuthMils);
  const [viewVersion, setViewVersion] = useState(0);
  const prevCenterRef = useRef(center);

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
    return () => {
      setCursorObserverProbe(null);
      setObserverAzimuthHandler(null);
    };
  }, []);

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
      const rayBearing =
        guidanceDistanceM !== null && guidanceDistanceM > 0.01
          ? azimuthDeg(activeAzimuthObserver, guidanceCenter)
          : guidanceBearing;
      const end = destinationPoint(
        activeAzimuthObserver,
        rayBearing,
        RAY_LENGTH_M
      );
      features.push({
        type: 'Feature',
        properties: { kind: 'azimuth-active', active: true },
        geometry: {
          type: 'LineString',
          coordinates: [
            [activeAzimuthObserver.lon, activeAzimuthObserver.lat],
            [end.lon, end.lat],
          ],
        },
      });

      for (
        let offset = -GRID_HALF_M;
        offset <= GRID_HALF_M;
        offset += GRID_STEP_M
      ) {
        const isAxis = offset === 0;
        // Linia równoległa do osi azymutu (stałe przesunięcie w lewo/prawo).
        const a1 = localPoint(
          guidanceCenter,
          guidanceBearing,
          -GRID_HALF_M,
          offset
        );
        const a2 = localPoint(
          guidanceCenter,
          guidanceBearing,
          GRID_HALF_M,
          offset
        );
        features.push({
          type: 'Feature',
          properties: {
            kind: 'grid-line',
            active: true,
            color: ACTIVE_COLOR,
            opacity: isAxis ? 0.8 : 0.32,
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
        // Linia równoległa do osi poprzecznej (stałe przesunięcie w przód/tył).
        const b1 = localPoint(
          guidanceCenter,
          guidanceBearing,
          offset,
          -GRID_HALF_M
        );
        const b2 = localPoint(
          guidanceCenter,
          guidanceBearing,
          offset,
          GRID_HALF_M
        );
        features.push({
          type: 'Feature',
          properties: {
            kind: 'grid-line',
            active: true,
            color: ACTIVE_COLOR,
            opacity: isAxis ? 0.8 : 0.32,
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

  // Kompas/kątomierz o stałej wielkości ekranowej: średnica = 25% wysokości
  // okna (promień 12,5%), wyśrodkowany na rzutowanej pozycji obserwatora.
  // Etykiety referencyjne (co 45°: stopnie lub miliradiany NATO) na większym
  // promieniu niż okrąg i kreski. Dodatkowo etykiety siatki naprowadzania
  // (100–500 m od centrum w czterech kierunkach perspektywy obserwatora).
  const viewport = ready && activeAzimuthObserver ? getViewport() : null;
  void viewVersion;

  if (!viewport || !activeAzimuthObserver) return null;

  const centerPx = viewport.project(
    activeAzimuthObserver.lon,
    activeAzimuthObserver.lat
  );
  const radiusPx =
    (Math.max(1, window.innerHeight) * COMPASS_DIAMETER_RATIO) / 2;
  // Etykiety kątów wewnątrz kątomierza (przy wewnętrznej stronie okręgu).
  const labelRadiusPx = Math.max(radiusPx * 0.58, radiusPx - 26);
  const labelFontPx = radiusPx < 60 ? 8 : radiusPx < 90 ? 10 : 11;

  const ticks = Array.from({ length: 24 }, (_, i) => {
    const deg = i * 15;
    const major = deg % 45 === 0;
    const tickLen = major ? Math.max(9, radiusPx * 0.16) : Math.max(5, radiusPx * 0.08);
    const rad = (deg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    return {
      deg,
      major,
      x1: centerPx.x + dx * radiusPx,
      y1: centerPx.y + dy * radiusPx,
      x2: centerPx.x + dx * (radiusPx + tickLen),
      y2: centerPx.y + dy * (radiusPx + tickLen),
    };
  });

  const labels = Array.from({ length: 8 }, (_, i) => {
    const deg = i * 45;
    const rad = (deg * Math.PI) / 180;
    const text = azimuthMils
      ? String(normalizeNatoMils(degToNatoMils(deg)))
      : `${deg}°`;
    return {
      deg,
      text,
      x: centerPx.x + Math.sin(rad) * labelRadiusPx,
      y: centerPx.y - Math.cos(rad) * labelRadiusPx,
    };
  });

  // Etykiety siatki naprowadzania: 100, 200, … 500 m w górę/dół/lewo/prawo
  // (góra = dalej od obserwatora wzdłuż azymutu).
  let gridLabels: Array<{
    key: string;
    text: string;
    x: number;
    y: number;
  }> = [];
  if (guidanceCenter && guidanceBearing !== null) {
    const p0 = viewport.project(guidanceCenter.lon, guidanceCenter.lat);
    const stepPoint = localPoint(
      guidanceCenter,
      guidanceBearing,
      GRID_STEP_M,
      0
    );
    const p1 = viewport.project(stepPoint.lon, stepPoint.lat);
    const spacingPx = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (spacingPx >= 14) {
      const add = (dir: string, fwd: number, left: number) => {
        const pt = localPoint(
          guidanceCenter,
          guidanceBearing as number,
          fwd,
          left
        );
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
    }
  }

  return (
    <div
      data-observers-protractor-labels
      data-observers-compass
      className="pointer-events-none absolute inset-0 z-20 select-none"
      aria-hidden="true"
    >
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        <circle
          cx={centerPx.x}
          cy={centerPx.y}
          r={radiusPx}
          fill="none"
          stroke={ACTIVE_COLOR}
          strokeOpacity={0.85}
          strokeWidth={1.3}
        />
        {ticks.map((tick) => (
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
      {labels.map((label) => (
        <span
          key={label.deg}
          className="absolute whitespace-nowrap bg-[var(--surface-primary)]/85 px-1 font-mono font-medium tabular-nums text-[#67b8cc]"
          style={{
            left: `${label.x}px`,
            top: `${label.y}px`,
            transform: 'translate(-50%, -50%)',
            fontSize: `${labelFontPx}px`,
            lineHeight: `${labelFontPx + 4}px`,
          }}
        >
          {label.text}
        </span>
      ))}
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
    </div>
  );
}
