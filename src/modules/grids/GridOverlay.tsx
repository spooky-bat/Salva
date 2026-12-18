import { useEffect, useState } from 'react';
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
import { buildViewportGrid } from './viewportGrid';
import type {
  GridEdgeTick,
  GridSquareLabel,
  GridSystemId,
} from './types';

const SOURCE_WGS84 = 'salva-grid-wgs84';
const SOURCE_UTM = 'salva-grid-utm';
const SOURCE_MGRS = 'salva-grid-mgrs';

/** Promień (px) wokół środka widoku, w którym etykiety siatki nie mogą zasłaniać celownika. */
const CENTER_LABEL_CLEARANCE = 64;

interface GridLayerDef {
  id: string;
  source: string;
}

const LAYER_DEFS: GridLayerDef[] = [
  { id: 'salva-grid-wgs84-line', source: SOURCE_WGS84 },
  { id: 'salva-grid-utm-line', source: SOURCE_UTM },
  { id: 'salva-grid-mgrs-line', source: SOURCE_MGRS },
];

interface GridLabelState {
  system: GridSystemId;
  edgeTicks: GridEdgeTick[];
  squareLabels: GridSquareLabel[];
  widthPx: number;
  heightPx: number;
}

function opacityFactorByKind(
  kind: string | undefined
): number {
  if (kind === 'gzd') return 0.92;
  if (kind === 'major') return 0.82;
  return 0.46;
}

function widthByKind(kind: string | undefined): number {
  if (kind === 'gzd') return 2;
  if (kind === 'major') return 1.5;
  return 1;
}

function lineOpacityExpr(factor: number): unknown[] {
  return [
    'match',
    ['get', 'kind'],
    'gzd',
    Number((opacityFactorByKind('gzd') * factor).toFixed(3)),
    'major',
    Number((opacityFactorByKind('major') * factor).toFixed(3)),
    Number((opacityFactorByKind('minor') * factor).toFixed(3)),
  ];
}

const LINE_WIDTH_EXPR = [
  'match',
  ['get', 'kind'],
  'gzd',
  widthByKind('gzd'),
  'major',
  widthByKind('major'),
  widthByKind('minor'),
];

function initialLayer(def: GridLayerDef): LayerSpecification {
  const appearance = resolveGridAppearance(useGridPrefsStore.getState());
  return {
    id: def.id,
    type: 'line',
    source: def.source,
    paint: {
      'line-color': appearance.color,
      'line-opacity': lineOpacityExpr(appearance.factor) as never,
      'line-width': LINE_WIDTH_EXPR as never,
    },
  };
}

function applyPaint(
  map: NonNullable<ReturnType<typeof useMapRuntime.getState>['map']>,
  prefs: GridPrefs
) {
  const appearance = resolveGridAppearance(prefs);
  for (const def of LAYER_DEFS) {
    if (!map.getLayer(def.id)) continue;
    map.setPaintProperty(def.id, 'line-color', appearance.color);
    map.setPaintProperty(
      def.id,
      'line-opacity',
      lineOpacityExpr(appearance.factor) as never
    );
  }
}

export function GridOverlay() {
  const map = useMapRuntime((s) => s.map);
  const ready = useMapRuntime((s) => s.ready);
  const centerPick = useMapRuntime((s) => s.activePickMode === 'center');
  const [labels, setLabels] = useState<GridLabelState | null>(null);

  const system = useGridPrefsStore((s) => s.system);
  const highlightColor = useGridPrefsStore((s) => s.highlightColor);
  const brightness = useGridPrefsStore((s) => s.brightness);
  const autoContrast = useGridPrefsStore((s) => s.autoContrast);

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
      const canvas = map.getCanvas();
      const widthPx = canvas.clientWidth || 800;
      const heightPx = canvas.clientHeight || 600;
      const result = buildViewportGrid(prefs.system, {
        bounds: {
          west: b.getWest(),
          south: b.getSouth(),
          east: b.getEast(),
          north: b.getNorth(),
        },
        zoom: map.getZoom(),
        centerLat: c.lat,
        widthPx,
        heightPx,
        project: (lon, lat) => {
          const p = map.project([lon, lat]);
          return { x: p.x, y: p.y };
        },
      });

      upsertGeoJsonSource(
        map,
        SOURCE_WGS84,
        prefs.system === 'wgs84' ? result.geoJson : EMPTY_FC
      );
      upsertGeoJsonSource(
        map,
        SOURCE_UTM,
        prefs.system === 'utm' ? result.geoJson : EMPTY_FC
      );
      upsertGeoJsonSource(
        map,
        SOURCE_MGRS,
        prefs.system === 'mgrs' ? result.geoJson : EMPTY_FC
      );

      setLabels({
        system: prefs.system,
        edgeTicks: result.edgeTicks,
        squareLabels: result.squareLabels,
        widthPx,
        heightPx,
      });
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
    map.on('terrain', schedule);

    return () => {
      unsubscribe();
      if (raf) cancelAnimationFrame(raf);
      map.off('move', schedule);
      map.off('resize', schedule);
      map.off('terrain', schedule);
      for (const def of LAYER_DEFS) removeLayerSafe(map, def.id);
      removeSourceSafe(map, SOURCE_WGS84);
      removeSourceSafe(map, SOURCE_UTM);
      removeSourceSafe(map, SOURCE_MGRS);
    };
  }, [map, ready]);

  if (!labels || labels.system !== system || !ready) return null;

  const appearance = resolveGridAppearance({
    highlightColor,
    brightness,
    autoContrast,
  });
  const labelColor =
    highlightColor === 'neutral'
      ? 'var(--text-primary)'
      : appearance.color;
  const squareOpacity = Math.max(0.35, appearance.factor);
  const tickOpacity = Math.max(0.45, appearance.factor);
  const centerX = labels.widthPx / 2;
  const centerY = labels.heightPx / 2;
  // W trybie celowania (środek widoku) etykiety kwadratów/GZD w pobliżu
  // celownika są ukrywane, żeby nie zasłaniały środka ani pierścienia.
  const visibleSquareLabels = centerPick
    ? labels.squareLabels.filter(
        (sq) =>
          Math.hypot(sq.xPx - centerX, sq.yPx - centerY) >
          CENTER_LABEL_CLEARANCE
      )
    : labels.squareLabels;

  return (
    <div
      aria-hidden="true"
      data-grid-labels={system}
      className="pointer-events-none absolute inset-0 select-none overflow-hidden"
    >
      {visibleSquareLabels.map((sq) => (
        <div
          key={sq.id}
          data-grid-square-label
          style={{
            left: `${Math.round(sq.xPx)}px`,
            top: `${Math.round(sq.yPx)}px`,
            transform: 'translate(-50%, -50%)',
            opacity: squareOpacity,
            color: labelColor,
          }}
          className={`absolute rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/80 px-1.5 py-0.5 font-mono tabular-nums tracking-wider ${
            sq.kind === 'gzd'
              ? 'text-[11px] font-semibold'
              : 'text-[10px] font-medium'
          }`}
        >
          {sq.label}
        </div>
      ))}

      {labels.edgeTicks.map((tick) => {
        const isTop = tick.side === 'top';
        const isBottom = tick.side === 'bottom';
        const isLeft = tick.side === 'left';
        const posStyle: React.CSSProperties = isTop
          ? { left: `${Math.round(tick.posPx)}px`, top: '4px', transform: 'translateX(-50%)' }
          : isBottom
            ? { left: `${Math.round(tick.posPx)}px`, bottom: '4px', transform: 'translateX(-50%)' }
            : isLeft
              ? { left: '58px', top: `${Math.round(tick.posPx)}px`, transform: 'translateY(-50%)' }
              : { right: '4px', top: `${Math.round(tick.posPx)}px`, transform: 'translateY(-50%)' };

        return (
          <div
            key={tick.id}
            data-grid-edge-label={tick.side}
            style={{
              ...posStyle,
              opacity: tickOpacity,
              color: labelColor,
            }}
            className={`absolute rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/90 px-1 py-0.5 font-mono text-[10px] leading-none tabular-nums shadow-xs ${
              tick.kind === 'major' ? 'font-semibold' : 'font-normal'
            }`}
          >
            {tick.label}
          </div>
        );
      })}
    </div>
  );
}
