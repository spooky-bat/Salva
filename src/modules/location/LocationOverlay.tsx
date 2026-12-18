import { useEffect } from 'react';
import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';
import { useLocationStore } from '@/lib/contracts/location';
import { circlePolygonRing } from '@/lib/geo/geometry';
import {
  EMPTY_FC,
  addLayerIfMissing,
  removeLayer,
  removeSource,
  upsertGeoJsonSource,
  type MapLayerSpec,
} from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';

const SOURCE_ID = 'salva-location';

const LAYERS: MapLayerSpec[] = [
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
  const ready = useMapRuntime((s) => s.ready);
  const position = useLocationStore((s) => s.position);

  // Nasłuch GPS jest uruchamiany neutralnie w shellu (`startGpsWatch`),
  // niezależnie od tego, czy moduł lokalizacji jest włączony.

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
    if (!position) {
      upsertGeoJsonSource(SOURCE_ID, EMPTY_FC);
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
    upsertGeoJsonSource(SOURCE_ID, fc);
  }, [ready, position]);

  return null;
}
