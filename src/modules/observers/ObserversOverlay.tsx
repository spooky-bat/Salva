import { useEffect } from 'react';
import type { Feature, FeatureCollection, Point } from 'geojson';
import { t } from '@/lib/i18n';
import {
  EMPTY_FC,
  addLayerIfMissing,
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
import { useObserversStore } from './store';

const SOURCE_ID = 'salva-observers';
const PICK_ID = 'observers';
const ACTIVE_COLOR = '#67b8cc';
const INACTIVE_COLOR = '#8c8c8c';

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
];

/**
 * Nakładka mapy modułu „Obserwatorzy”: wszyscy obserwatorzy jako punkty na
 * mapie (aktywny wyróżniony kolorem, pozostali wytłumieni) oraz wskazywanie
 * pozycji nowego obserwatora kursorem (środek widoku).
 */
export function ObserversOverlay() {
  const ready = useMapRuntime((s) => s.ready);
  const observers = useObserversStore((s) => s.observers);
  const activeId = useObserversStore((s) => s.activeId);
  const pendingAdd = useObserversStore((s) => s.pendingAdd);

  useEffect(() => {
    if (!pendingAdd) {
      clearCursorSession(PICK_ID);
      return;
    }
    setCursorSession(
      PICK_ID,
      (lat, lon) => {
        useObserversStore.getState().addObserver(lat, lon);
        return true;
      },
      {
        hint: t('observers.pickHint'),
        onCancel: () => useObserversStore.getState().cancelAddObserver(),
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
    const features: Array<Feature<Point, { kind: string; active: boolean }>> =
      [];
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
    }
    const fc: FeatureCollection<
      Point,
      { kind: string; active: boolean }
    > = { type: 'FeatureCollection', features };
    upsertGeoJsonSource(SOURCE_ID, fc);
  }, [ready, observers, activeId]);

  return null;
}
