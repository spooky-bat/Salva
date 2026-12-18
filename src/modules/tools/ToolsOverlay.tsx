import { useEffect } from 'react';
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import type { LayerSpecification } from 'maplibre-gl';
import {
  EMPTY_FC,
  removeLayerSafe,
  removeSourceSafe,
  upsertGeoJsonSource,
} from '@/lib/map/layers';
import {
  clearPickHandler,
  setPickHandler,
  useMapRuntime,
} from '@/lib/map/runtime';
import { t } from '@/lib/i18n';
import { useToolsStore } from './store';

const SOURCE_ID = 'salva-tools';

const LAYERS: LayerSpecification[] = [
  {
    id: 'salva-tools-line',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'measure-line'],
    paint: {
      'line-color': '#ededed',
      'line-opacity': 0.9,
      'line-width': 2,
      'line-dasharray': [2, 1],
    },
  },
  {
    id: 'salva-tools-point',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['in', ['get', 'kind'], ['literal', ['measure-start', 'measure-end']]],
    paint: {
      'circle-radius': 6,
      'circle-color': '#ededed',
      'circle-stroke-color': '#0a0a0a',
      'circle-stroke-width': 2,
    },
  },
];

export function ToolsOverlay() {
  const map = useMapRuntime((s) => s.map);
  const ready = useMapRuntime((s) => s.ready);
  const pickMode = useToolsStore((s) => s.pickMode);
  const measureStart = useToolsStore((s) => s.measureStart);
  const measureEnd = useToolsStore((s) => s.measureEnd);

  useEffect(() => {
    if (pickMode === 'idle') {
      clearPickHandler('tools');
      return;
    }
    const hint =
      pickMode === 'marker'
        ? t('tools.markerPickActive')
        : measureStart
          ? t('tools.measureActiveEnd')
          : t('tools.measureActiveStart');
    setPickHandler(
      'tools',
      (lat, lon, elevM) => {
        useToolsStore.getState().handlePick(lat, lon, elevM);
      },
      {
        hint,
        onCancel: () => useToolsStore.getState().setPickMode('idle'),
      }
    );
    return () => clearPickHandler('tools');
  }, [pickMode, measureStart]);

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
    const features: Array<Feature<Point | LineString, { kind: string }>> = [];
    if (measureStart) {
      features.push({
        type: 'Feature',
        properties: { kind: 'measure-start' },
        geometry: {
          type: 'Point',
          coordinates: [measureStart.lon, measureStart.lat],
        },
      });
    }
    if (measureStart && measureEnd) {
      features.push({
        type: 'Feature',
        properties: { kind: 'measure-line' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [measureStart.lon, measureStart.lat],
            [measureEnd.lon, measureEnd.lat],
          ],
        },
      });
      features.push({
        type: 'Feature',
        properties: { kind: 'measure-end' },
        geometry: {
          type: 'Point',
          coordinates: [measureEnd.lon, measureEnd.lat],
        },
      });
    }
    const fc: FeatureCollection<Point | LineString, { kind: string }> = {
      type: 'FeatureCollection',
      features,
    };
    upsertGeoJsonSource(map, SOURCE_ID, fc);
  }, [map, ready, measureStart, measureEnd]);

  return null;
}
