import { useEffect, useRef } from 'react';
import type { FeatureCollection, Polygon } from 'geojson';
import {
  EMPTY_FC,
  addLayerIfMissing,
  getMapCenter,
  onMapViewChange,
  upsertGeoJsonSource,
} from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';
import type { OfflineBounds } from '@/lib/contracts/offlineMap';
import { boundsFromCorners } from './tileMath';
import { useOfflineMapUiStore } from './store';

const SOURCE_ID = 'offline-map-rect';
const FILL_LAYER_ID = 'offline-map-rect-fill';
const LINE_LAYER_ID = 'offline-map-rect-line';

function rectangleFeature(bounds: OfflineBounds): FeatureCollection<Polygon> {
  const { west, south, east, north } = bounds;
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [west, south],
              [east, south],
              [east, north],
              [west, north],
              [west, south],
            ],
          ],
        },
      },
    ],
  };
}

/** Podgląd wybranego obszaru (prostokąt) na mapie — widoczny tylko gdy wybór aktywny. */
export function OfflineMapOverlay() {
  const mapReady = useMapRuntime((s) => s.ready);
  const pendingBounds = useOfflineMapUiStore((s) => s.pendingBounds);
  const cornerA = useOfflineMapUiStore((s) => s.cornerA);
  const hadShapeRef = useRef(false);

  useEffect(() => {
    if (!mapReady) return;
    const update = () => {
      let bounds: OfflineBounds | null = pendingBounds;
      if (!bounds && cornerA) {
        const center = getMapCenter();
        if (center) bounds = boundsFromCorners(cornerA, center);
      }
      if (!bounds && !hadShapeRef.current) return;
      hadShapeRef.current = Boolean(bounds);
      upsertGeoJsonSource(SOURCE_ID, bounds ? rectangleFeature(bounds) : EMPTY_FC);
      addLayerIfMissing({
        id: FILL_LAYER_ID,
        type: 'fill',
        source: SOURCE_ID,
        paint: {
          'fill-color': '#67b8cc',
          'fill-opacity': 0.12,
        },
      });
      addLayerIfMissing({
        id: LINE_LAYER_ID,
        type: 'line',
        source: SOURCE_ID,
        paint: {
          'line-color': '#67b8cc',
          'line-width': 2,
        },
      });
    };
    update();
    const unsubscribe = onMapViewChange(update);
    return unsubscribe;
  }, [mapReady, pendingBounds, cornerA]);

  return null;
}
