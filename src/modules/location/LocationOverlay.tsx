import { useEffect } from 'react';
import type { LayerSpecification } from 'maplibre-gl';
import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';
import { useLocationStore } from '@/lib/contracts/location';
import { circlePolygonRing } from '@/lib/geo/geometry';
import {
  EMPTY_FC,
  removeLayerSafe,
  removeSourceSafe,
  upsertGeoJsonSource,
} from '@/lib/map/layers';
import { useMapRuntime } from '@/lib/map/runtime';
import { platform } from '@/lib/platform';

const SOURCE_ID = 'salva-location';

const LAYERS: LayerSpecification[] = [
  {
    id: 'salva-location-accuracy',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'accuracy'],
    paint: {
      'fill-color': '#67b8cc',
      'fill-opacity': 0.12,
    },
  },
  {
    id: 'salva-location-dot',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'point'],
    paint: {
      'circle-radius': 7,
      'circle-color': '#67b8cc',
      'circle-stroke-color': '#0a0a0a',
      'circle-stroke-width': 2.5,
      'circle-opacity': 0.95,
    },
  },
];

export function LocationOverlay() {
  const map = useMapRuntime((s) => s.map);
  const ready = useMapRuntime((s) => s.ready);
  const enabled = useLocationStore((s) => s.enabled);
  const position = useLocationStore((s) => s.position);

  // Nasłuch GPS przez port platformy (web teraz, natywny adapter później).
  useEffect(() => {
    const store = useLocationStore.getState();
    if (!enabled) {
      store.markOff();
      return;
    }
    store.markConnecting();
    const stop = platform.geo.watch(
      (fix) => useLocationStore.getState().applyFix(fix),
      (reason) => useLocationStore.getState().applyError(reason)
    );
    return () => {
      stop();
    };
  }, [enabled]);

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
    if (!position) {
      upsertGeoJsonSource(map, SOURCE_ID, EMPTY_FC);
      return;
    }
    const features: Array<Feature<Point | Polygon, { kind: string }>> = [
      {
        type: 'Feature',
        properties: { kind: 'point' },
        geometry: {
          type: 'Point',
          coordinates: [position.lon, position.lat],
        },
      },
    ];
    if (position.accuracyM > 0) {
      features.push({
        type: 'Feature',
        properties: { kind: 'accuracy' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            circlePolygonRing(
              { lat: position.lat, lon: position.lon },
              Math.min(position.accuracyM, 2000),
              48
            ),
          ],
        },
      });
    }
    const fc: FeatureCollection<Point | Polygon, { kind: string }> = {
      type: 'FeatureCollection',
      features,
    };
    upsertGeoJsonSource(map, SOURCE_ID, fc);
  }, [map, ready, position]);

  return null;
}
