import { useEffect } from 'react';
import type { FeatureCollection } from 'geojson';
import type { LayerSpecification } from 'maplibre-gl';
import { useGeoJsonStore } from '@/lib/contracts/geojson';
import {
  EMPTY_FC,
  removeLayerSafe,
  removeSourceSafe,
  upsertGeoJsonSource,
} from '@/lib/map/layers';
import { useMapRuntime } from '@/lib/map/runtime';

const SOURCE_ID = 'salva-draw';

const LAYERS: LayerSpecification[] = [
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
  const map = useMapRuntime((s) => s.map);
  const ready = useMapRuntime((s) => s.ready);
  const features = useGeoJsonStore((s) => s.features);

  useEffect(() => {
    if (!map || !ready) return;
    upsertGeoJsonSource(map, SOURCE_ID, EMPTY_FC);
    for (const layer of LAYERS) {
      if (!map.getLayer(layer.id)) map.addLayer(layer);
    }
    return () => {
      for (const layer of LAYERS) removeLayerSafe(map, layer.id);
      removeSourceSafe(map, SOURCE_ID);
    };
  }, [map, ready]);

  useEffect(() => {
    if (!map || !ready) return;
    const fc: FeatureCollection = {
      type: 'FeatureCollection',
      features,
    };
    upsertGeoJsonSource(map, SOURCE_ID, fc);
  }, [map, ready, features]);

  return null;
}
