import { useEffect } from 'react';
import type { FeatureCollection } from 'geojson';
import { useGeoJsonStore } from '@/lib/contracts/geojson';
import {
  EMPTY_FC,
  addLayerIfMissing,
  removeLayer,
  removeSource,
  upsertGeoJsonSource,
  type MapLayerSpec,
} from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';

const SOURCE_ID = 'salva-draw';

const LAYERS: MapLayerSpec[] = [
  {
    id: 'salva-draw-polygon-fill',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['geometry-type'], 'Polygon'],
    paint: { 'fill-color': '#3fb950', 'fill-opacity': 0.15 },
  },
  {
    id: 'salva-draw-polygon-line',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['geometry-type'], 'Polygon'],
    paint: {
      'line-color': '#3fb950',
      'line-opacity': 0.85,
      'line-width': 1.5,
      'line-dasharray': [3, 2],
    },
  },
  {
    id: 'salva-draw-line',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['geometry-type'], 'LineString'],
    paint: {
      'line-color': '#ededed',
      'line-opacity': 0.85,
      'line-width': 2,
    },
  },
  {
    id: 'salva-draw-point',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['==', ['geometry-type'], 'Point'],
    paint: {
      'circle-radius': 6,
      'circle-color': '#fbbf24',
      'circle-stroke-color': '#0a0a0a',
      'circle-stroke-width': 2,
    },
  },
];

export function DrawOverlay() {
  const ready = useMapRuntime((s) => s.ready);
  const features = useGeoJsonStore((s) => s.features);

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
    const fc: FeatureCollection = {
      type: 'FeatureCollection',
      features,
    };
    upsertGeoJsonSource(SOURCE_ID, fc);
  }, [ready, features]);

  return null;
}
