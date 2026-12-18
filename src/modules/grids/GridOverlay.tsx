import { useEffect } from 'react';
import type { LayerSpecification } from 'maplibre-gl';
import {
  EMPTY_FC,
  removeLayerSafe,
  removeSourceSafe,
  upsertGeoJsonSource,
} from '@/lib/map/layers';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  resolveGridAppearance,
  useGridPrefsStore,
  type GridPrefs,
} from '@/lib/contracts/grids';
import { buildGrids } from './gridMath';

const SOURCE_WGS84 = 'salva-grid-wgs84';
const SOURCE_UTM = 'salva-grid-utm';
const SOURCE_MGRS = 'salva-grid-mgrs';

interface GridLayerDef {
  id: string;
  source: string;
  /** Mnożnik krycia względem bazowego 0.46 (jak w Horyzoncie). */
  opacityFactor: number;
  dash?: number[];
}

const LAYER_DEFS: GridLayerDef[] = [
  {
    id: 'salva-grid-wgs84-line',
    source: SOURCE_WGS84,
    opacityFactor: 0.7,
  },
  {
    id: 'salva-grid-utm-line',
    source: SOURCE_UTM,
    opacityFactor: 1,
  },
  {
    id: 'salva-grid-mgrs-line',
    source: SOURCE_MGRS,
    opacityFactor: 1,
    dash: [4, 4],
  },
];

const BASE_OPACITY = 0.46;

function lineOpacity(def: GridLayerDef, factor: number): number {
  return Number((BASE_OPACITY * factor * def.opacityFactor).toFixed(3));
}

function initialLayer(def: GridLayerDef): LayerSpecification {
  const appearance = resolveGridAppearance(useGridPrefsStore.getState());
  return {
    id: def.id,
    type: 'line',
    source: def.source,
    paint: {
      'line-color': appearance.color,
      'line-opacity': lineOpacity(def, appearance.factor),
      'line-width': 1,
      ...(def.dash ? { 'line-dasharray': def.dash } : {}),
    },
  };
}

function applyPaint(map: NonNullable<ReturnType<typeof useMapRuntime.getState>['map']>, prefs: GridPrefs) {
  const appearance = resolveGridAppearance(prefs);
  for (const def of LAYER_DEFS) {
    if (!map.getLayer(def.id)) continue;
    map.setPaintProperty(def.id, 'line-color', appearance.color);
    map.setPaintProperty(
      def.id,
      'line-opacity',
      lineOpacity(def, appearance.factor)
    );
  }
}

export function GridOverlay() {
  const map = useMapRuntime((s) => s.map);
  const ready = useMapRuntime((s) => s.ready);

  useEffect(() => {
    if (!map || !ready) return;

    upsertGeoJsonSource(map, SOURCE_WGS84, EMPTY_FC);
    upsertGeoJsonSource(map, SOURCE_UTM, EMPTY_FC);
    upsertGeoJsonSource(map, SOURCE_MGRS, EMPTY_FC);

    for (const def of LAYER_DEFS) {
      if (!map.getLayer(def.id)) map.addLayer(initialLayer(def));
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

      const prefs = useGridPrefsStore.getState();
      applyPaint(map, prefs);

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
      upsertGeoJsonSource(
        map,
        SOURCE_WGS84,
        prefs.enabled.wgs84 ? grids.wgs84 : EMPTY_FC
      );
      upsertGeoJsonSource(
        map,
        SOURCE_UTM,
        prefs.enabled.utm ? grids.metric : EMPTY_FC
      );
      upsertGeoJsonSource(
        map,
        SOURCE_MGRS,
        prefs.enabled.mgrs ? grids.metric : EMPTY_FC
      );
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const unsubscribe = useGridPrefsStore.subscribe(() => {
      lastRun = 0;
      schedule();
    });

    update();
    map.on('move', schedule);
    map.on('resize', schedule);

    return () => {
      unsubscribe();
      if (raf) cancelAnimationFrame(raf);
      map.off('move', schedule);
      map.off('resize', schedule);
      for (const def of LAYER_DEFS) removeLayerSafe(map, def.id);
      removeSourceSafe(map, SOURCE_WGS84);
      removeSourceSafe(map, SOURCE_UTM);
      removeSourceSafe(map, SOURCE_MGRS);
    };
  }, [map, ready]);

  return null;
}
