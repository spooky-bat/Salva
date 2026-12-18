import { useEffect } from 'react';
import type { LayerSpecification } from 'maplibre-gl';
import {
  EMPTY_FC,
  removeLayerSafe,
  removeSourceSafe,
  upsertGeoJsonSource,
} from '@/lib/map/layers';
import { useMapRuntime } from '@/lib/map/runtime';
import { buildGrids } from './gridMath';

const SOURCE_WGS84 = 'salva-grid-wgs84';
const SOURCE_UTM = 'salva-grid-utm';
const SOURCE_MGRS = 'salva-grid-mgrs';

const LAYERS: LayerSpecification[] = [
  {
    id: 'salva-grid-wgs84-line',
    type: 'line',
    source: SOURCE_WGS84,
    paint: {
      'line-color': '#67b8cc',
      'line-opacity': 0.22,
      'line-width': 1,
    },
  },
  {
    id: 'salva-grid-utm-line',
    type: 'line',
    source: SOURCE_UTM,
    paint: {
      'line-color': '#e5e5e5',
      'line-opacity': 0.16,
      'line-width': 1,
    },
  },
  {
    id: 'salva-grid-mgrs-line',
    type: 'line',
    source: SOURCE_MGRS,
    paint: {
      'line-color': '#3fb950',
      'line-opacity': 0.28,
      'line-width': 1,
      'line-dasharray': [4, 4],
    },
  },
];

export function GridOverlay() {
  const map = useMapRuntime((s) => s.map);
  const ready = useMapRuntime((s) => s.ready);

  useEffect(() => {
    if (!map || !ready) return;

    upsertGeoJsonSource(map, SOURCE_WGS84, EMPTY_FC);
    upsertGeoJsonSource(map, SOURCE_UTM, EMPTY_FC);
    upsertGeoJsonSource(map, SOURCE_MGRS, EMPTY_FC);

    for (const layer of LAYERS) {
      if (!map.getLayer(layer.id)) map.addLayer(layer);
    }

    let raf = 0;
    let lastRun = 0;
    const update = () => {
      raf = 0;
      const now = performance.now();
      if (now - lastRun < 60) {
        raf = requestAnimationFrame(update);
        return;
      }
      lastRun = now;
      const b = map.getBounds();
      const c = map.getCenter();
      const grids = buildGrids(
        {
          west: b.getWest(),
          east: b.getEast(),
          south: b.getSouth(),
          north: b.getNorth(),
        },
        c.lat,
        c.lng
      );
      upsertGeoJsonSource(map, SOURCE_WGS84, grids.wgs84);
      upsertGeoJsonSource(map, SOURCE_UTM, grids.metric);
      upsertGeoJsonSource(map, SOURCE_MGRS, grids.metric);
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    map.on('move', schedule);
    map.on('resize', schedule);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      map.off('move', schedule);
      map.off('resize', schedule);
      for (const layer of LAYERS) removeLayerSafe(map, layer.id);
      removeSourceSafe(map, SOURCE_WGS84);
      removeSourceSafe(map, SOURCE_UTM);
      removeSourceSafe(map, SOURCE_MGRS);
    };
  }, [map, ready]);

  return null;
}
