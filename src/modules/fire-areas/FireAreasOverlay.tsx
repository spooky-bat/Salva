import { useEffect } from 'react';
import type {
  Feature,
  FeatureCollection,
  LineString,
  Point,
  Polygon,
} from 'geojson';
import { t } from '@/lib/i18n';
import { circleBounds, circlePolygonRing } from '@/lib/geo/geometry';
import {
  EMPTY_FC,
  addLayerIfMissing,
  fitBounds,
  removeLayer,
  removeSource,
  upsertGeoJsonSource,
  type MapLayerSpec,
} from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  clearCursorSession,
  setCursorSession,
} from '@/lib/contracts/cursor';
import {
  fireAreaGroupColor,
  useFireAreasStore,
} from './store';

const SOURCE_ID = 'salva-fire-areas';
const PICK_ID = 'fire-areas';
const DIM_COLOR = '#8c8c8c';
const CIRCLE_STEPS = 64;

const LAYERS: MapLayerSpec[] = [
  {
    id: 'salva-fire-areas-fill',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'area-fill'],
    paint: {
      'fill-color': ['get', 'color'],
      'fill-opacity': ['get', 'opacity'],
    },
  },
  {
    id: 'salva-fire-areas-outline',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'area-outline'],
    paint: {
      'line-color': ['get', 'color'],
      'line-opacity': ['get', 'opacity'],
      'line-width': ['get', 'width'],
    },
  },
  {
    id: 'salva-fire-areas-center',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'area-center'],
    paint: {
      'circle-radius': 4,
      'circle-color': ['get', 'color'],
      'circle-opacity': ['get', 'opacity'],
      'circle-stroke-color': '#0a0a0a',
      'circle-stroke-width': 1.5,
      'circle-stroke-opacity': ['get', 'opacity'],
    },
  },
  {
    id: 'salva-fire-areas-preview-fill',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'preview-fill'],
    paint: {
      'fill-color': ['get', 'color'],
      'fill-opacity': ['get', 'opacity'],
    },
  },
  {
    id: 'salva-fire-areas-preview-outline',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'preview-outline'],
    paint: {
      'line-color': ['get', 'color'],
      'line-opacity': ['get', 'opacity'],
      'line-width': 2,
      'line-dasharray': [4, 3],
    },
  },
];

/**
 * Nakładka mapy modułu „Obszary ostrzału”:
 * - wszystkie obszary widoczne stale; aktywna grupa w swoim kolorze,
 *   pozostałe grupy wytłumione (szare),
 * - „+” przy obszarze włącza prototypowe wskazanie punktu na mapie (tap),
 * - wybór grupy dopasowuje widok mapy do obszarów tej grupy.
 */
export function FireAreasOverlay() {
  const ready = useMapRuntime((s) => s.ready);
  const center = useMapRuntime((s) => s.center);
  const areas = useFireAreasStore((s) => s.areas);
  const activeGroup = useFireAreasStore((s) => s.activeGroup);
  const pendingAdd = useFireAreasStore((s) => s.pendingAdd);
  const pendingRadiusM = useFireAreasStore((s) => s.pendingRadiusM);
  const focusTick = useFireAreasStore((s) => s.focusTick);

  useEffect(() => {
    if (!pendingAdd) {
      clearCursorSession(PICK_ID);
      return;
    }
    setCursorSession(
      PICK_ID,
      (lat, lon) => {
        useFireAreasStore.getState().addArea(lat, lon);
        return true;
      },
      {
        hint: t('fireAreas.pickHint'),
        onCancel: () => useFireAreasStore.getState().cancelAddArea(),
      }
    );
    return () => clearCursorSession(PICK_ID);
  }, [pendingAdd]);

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
      Feature<
        Polygon | LineString | Point,
        {
          kind: string;
          color: string;
          opacity: number;
          width?: number;
        }
      >
    > = [];

    for (const area of areas) {
      const active = area.group === activeGroup;
      const color = active ? fireAreaGroupColor(area.group) : DIM_COLOR;
      const ring = circlePolygonRing(
        { lat: area.lat, lon: area.lon },
        area.radiusM,
        CIRCLE_STEPS
      );
      features.push({
        type: 'Feature',
        properties: {
          kind: 'area-fill',
          color,
          opacity: active ? 0.18 : 0.06,
        },
        geometry: { type: 'Polygon', coordinates: [ring] },
      });
      features.push({
        type: 'Feature',
        properties: {
          kind: 'area-outline',
          color,
          opacity: active ? 0.9 : 0.35,
          width: active ? 2 : 1.2,
        },
        geometry: { type: 'LineString', coordinates: ring },
      });
      features.push({
        type: 'Feature',
        properties: {
          kind: 'area-center',
          color,
          opacity: active ? 1 : 0.5,
        },
        geometry: {
          type: 'Point',
          coordinates: [area.lon, area.lat],
        },
      });
    }

    // Podglądowy obszar podczas dodawania: środek = środek mapy (kursor),
    // promień = pendingRadiusM (kontrolka − / +).
    if (pendingAdd && center && activeGroup !== null) {
      const color = fireAreaGroupColor(activeGroup);
      const ring = circlePolygonRing(center, pendingRadiusM, CIRCLE_STEPS);
      features.push({
        type: 'Feature',
        properties: {
          kind: 'preview-fill',
          color,
          opacity: 0.14,
        },
        geometry: { type: 'Polygon', coordinates: [ring] },
      });
      features.push({
        type: 'Feature',
        properties: {
          kind: 'preview-outline',
          color,
          opacity: 0.95,
        },
        geometry: { type: 'LineString', coordinates: ring },
      });
    }

    const fc: FeatureCollection<
      Polygon | LineString | Point,
      { kind: string; color: string; opacity: number; width?: number }
    > = { type: 'FeatureCollection', features };
    upsertGeoJsonSource(SOURCE_ID, fc);
  }, [ready, areas, activeGroup, pendingAdd, pendingRadiusM, center]);

  useEffect(() => {
    if (!ready || focusTick === 0) return;
    const {
      activeGroup: group,
      areas: list,
      focusedAreaId,
    } = useFireAreasStore.getState();
    if (group === null) return;
    const focused = focusedAreaId
      ? list.find((a) => a.id === focusedAreaId)
      : undefined;
    const targetAreas = focused
      ? [focused]
      : list.filter((a) => a.group === group);
    if (targetAreas.length === 0) return;
    let west = Infinity;
    let east = -Infinity;
    let south = Infinity;
    let north = -Infinity;
    for (const area of targetAreas) {
      const b = circleBounds({ lat: area.lat, lon: area.lon }, area.radiusM);
      west = Math.min(west, b.west);
      east = Math.max(east, b.east);
      south = Math.min(south, b.south);
      north = Math.max(north, b.north);
    }
    if (![west, east, south, north].every(Number.isFinite)) return;
    fitBounds(
      [
        [west, south],
        [east, north],
      ],
      {
        padding: { top: 88, bottom: 88, left: 80, right: 80 },
        maxZoom: 15,
        duration: 550,
      }
    );
  }, [ready, focusTick]);

  return null;
}
