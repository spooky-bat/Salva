import { useEffect } from 'react';
import type {
  Feature,
  FeatureCollection,
  LineString,
  Point,
  Polygon,
} from 'geojson';
import { t } from '@/lib/i18n';
import { circleBounds, circlePolygonRing } from '@/lib/geo/geometry';
import {
  EMPTY_FC,
  addLayerIfMissing,
  fitBounds,
  removeLayer,
  removeSource,
  upsertGeoJsonSource,
  upsertMapImage,
  type MapLayerSpec,
} from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  clearCursorSession,
  setCursorSession,
} from '@/lib/contracts/cursor';
import {
  FIRE_AREA_GROUP_COLORS,
  clampFireAreaIntensity,
  fireAreaGroupColor,
  useFireAreasStore,
} from './store';

const SOURCE_ID = 'salva-fire-areas';
const PICK_ID = 'fire-areas';
const DIM_COLOR = '#8c8c8c';
const CIRCLE_STEPS = 64;
const NEUTRAL_RGB = { r: 140, g: 140, b: 140 };

/** Miesza kolor grupy z neutralnym szarym — mniejsza intensywność = bardziej stłumiony. */
function muteColor(hex: string, factor: number): string {
  const f = Math.min(1, Math.max(0, factor));
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const value = parseInt(match[1], 16);
  const channels = [
    (value >> 16) & 255,
    (value >> 8) & 255,
    value & 255,
  ];
  const mixed = channels.map((c, i) => {
    const neutral = [NEUTRAL_RGB.r, NEUTRAL_RGB.g, NEUTRAL_RGB.b][i];
    return Math.round(neutral + (c - neutral) * f);
  });
  return `#${mixed.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

const DOTS_PATTERN_PREFIX = 'salva-fire-areas-dots';
const DOTS_PATTERN_DIM = `${DOTS_PATTERN_PREFIX}-dim`;
const DOTS_TILE_SIZE = 20;

function groupPatternId(group: number): string {
  const len = FIRE_AREA_GROUP_COLORS.length;
  const idx = ((Math.max(1, group) - 1) % len + len) % len;
  return `${DOTS_PATTERN_PREFIX}-${idx}`;
}

/** Kropkowany wzór (przezroczyste tło + kropki w podanym kolorze) do `fill-pattern`. */
function createDotsImage(color: string): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = DOTS_TILE_SIZE;
  canvas.height = DOTS_TILE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  const dots: Array<[number, number]> = [
    [5, 5],
    [15, 15],
  ];
  for (const [x, y] of dots) {
    ctx.beginPath();
    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

const LAYERS: MapLayerSpec[] = [
  {
    id: 'salva-fire-areas-fill',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'area-fill'],
    paint: {
      'fill-pattern': ['get', 'pattern'],
      'fill-opacity': ['get', 'opacity'],
    },
  },
  {
    id: 'salva-fire-areas-preview-fill',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'preview-fill'],
    paint: {
      'fill-pattern': ['get', 'pattern'],
      'fill-opacity': ['get', 'opacity'],
    },
  },
  {
    id: 'salva-fire-areas-outline',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'area-outline'],
    paint: {
      'line-color': ['get', 'color'],
      'line-opacity': ['get', 'opacity'],
      'line-width': ['get', 'width'],
    },
  },
  {
    id: 'salva-fire-areas-center',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'area-center'],
    paint: {
      'circle-radius': 3.5,
      'circle-color': ['get', 'color'],
      'circle-opacity': ['get', 'opacity'],
      'circle-stroke-color': '#0a0a0a',
      'circle-stroke-width': 1,
      'circle-stroke-opacity': ['get', 'opacity'],
    },
  },
  {
    id: 'salva-fire-areas-preview-outline',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'preview-outline'],
    paint: {
      'line-color': ['get', 'color'],
      'line-opacity': ['get', 'opacity'],
      'line-width': ['get', 'width'],
      'line-dasharray': [4, 3],
    },
  },
];

/**
 * Nakładka mapy modułu „Obszary ostrzału”:
 * - wszystkie obszary widoczne stale; aktywna grupa w swoim kolorze,
 *   pozostałe grupy wytłumione (szare),
 * - „+” przy obszarze włącza prototypowe wskazanie punktu na mapie (tap),
 * - wybór grupy dopasowuje widok mapy do obszarów tej grupy.
 */
export function FireAreasOverlay() {
  const ready = useMapRuntime((s) => s.ready);
  const center = useMapRuntime((s) => s.center);
  const areas = useFireAreasStore((s) => s.areas);
  const activeGroup = useFireAreasStore((s) => s.activeGroup);
  const pendingAdd = useFireAreasStore((s) => s.pendingAdd);
  const pendingRadiusM = useFireAreasStore((s) => s.pendingRadiusM);
  const focusTick = useFireAreasStore((s) => s.focusTick);
  const rawIntensity = useFireAreasStore((s) => s.intensity);
  const intensity = clampFireAreaIntensity(rawIntensity) / 100;

  useEffect(() => {
    if (!pendingAdd) {
      clearCursorSession(PICK_ID);
      return;
    }
    setCursorSession(
      PICK_ID,
      (lat, lon) => {
        useFireAreasStore.getState().addArea(lat, lon);
        return true;
      },
      {
        hint: t('fireAreas.pickHint'),
        onCancel: () => useFireAreasStore.getState().cancelAddArea(),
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

  // Obrazy wzorca kropek: kolory grup + szary dla nieaktywnych, tłumione
  // razem z suwakiem intensywności.
  useEffect(() => {
    if (!ready) return;
    const dimImage = createDotsImage(muteColor(DIM_COLOR, intensity));
    if (dimImage) upsertMapImage(DOTS_PATTERN_DIM, dimImage);
    FIRE_AREA_GROUP_COLORS.forEach((hex, idx) => {
      const image = createDotsImage(muteColor(hex, intensity));
      if (image) upsertMapImage(`${DOTS_PATTERN_PREFIX}-${idx}`, image);
    });
  }, [ready, intensity]);

  useEffect(() => {
    if (!ready) return;
    const features: Array<
      Feature<
        Polygon | LineString | Point,
        {
          kind: string;
          color: string;
          opacity: number;
          width?: number;
          pattern?: string;
        }
      >
    > = [];

    for (const area of areas) {
      const active = area.group === activeGroup;
      const baseColor = active
        ? fireAreaGroupColor(area.group)
        : DIM_COLOR;
      const color = muteColor(baseColor, intensity);
      const ring = circlePolygonRing(
        { lat: area.lat, lon: area.lon },
        area.radiusM,
        CIRCLE_STEPS
      );
      features.push({
        type: 'Feature',
        properties: {
          kind: 'area-fill',
          color,
          opacity: (active ? 0.75 : 0.35) * intensity,
          pattern: active
            ? groupPatternId(area.group)
            : DOTS_PATTERN_DIM,
        },
        geometry: { type: 'Polygon', coordinates: [ring] },
      });
      features.push({
        type: 'Feature',
        properties: {
          kind: 'area-outline',
          color,
          opacity: (active ? 0.9 : 0.35) * intensity,
          width: active ? 1.5 : 1,
        },
        geometry: { type: 'LineString', coordinates: ring },
      });
      features.push({
        type: 'Feature',
        properties: {
          kind: 'area-center',
          color,
          opacity: (active ? 0.85 : 0.45) * intensity,
        },
        geometry: {
          type: 'Point',
          coordinates: [area.lon, area.lat],
        },
      });
    }

    // Podglądowy obszar podczas dodawania: środek = środek mapy (kursor),
    // promień = pendingRadiusM (kontrolka − / +). Bez wypełnienia wnętrza.
    if (pendingAdd && center && activeGroup !== null) {
      const color = muteColor(fireAreaGroupColor(activeGroup), intensity);
      const ring = circlePolygonRing(center, pendingRadiusM, CIRCLE_STEPS);
      const pattern = groupPatternId(activeGroup);
      features.push({
        type: 'Feature',
        properties: {
          kind: 'preview-fill',
          color,
          opacity: 0.75 * intensity,
          pattern,
        },
        geometry: { type: 'Polygon', coordinates: [ring] },
      });
      features.push({
        type: 'Feature',
        properties: {
          kind: 'preview-outline',
          color,
          opacity: 0.95 * intensity,
          width: 1.6,
        },
        geometry: { type: 'LineString', coordinates: ring },
      });
    }

    const fc: FeatureCollection<
      Polygon | LineString | Point,
      {
        kind: string;
        color: string;
        opacity: number;
        width?: number;
        pattern?: string;
      }
    > = { type: 'FeatureCollection', features };
    upsertGeoJsonSource(SOURCE_ID, fc);
  }, [ready, areas, activeGroup, pendingAdd, pendingRadiusM, center, intensity]);

  useEffect(() => {
    if (!ready || focusTick === 0) return;
    const {
      activeGroup: group,
      areas: list,
      focusedAreaId,
    } = useFireAreasStore.getState();
    if (group === null) return;
    const focused = focusedAreaId
      ? list.find((a) => a.id === focusedAreaId)
      : undefined;
    const targetAreas = focused
      ? [focused]
      : list.filter((a) => a.group === group);
    if (targetAreas.length === 0) return;
    let west = Infinity;
    let east = -Infinity;
    let south = Infinity;
    let north = -Infinity;
    for (const area of targetAreas) {
      const b = circleBounds({ lat: area.lat, lon: area.lon }, area.radiusM);
      west = Math.min(west, b.west);
      east = Math.max(east, b.east);
      south = Math.min(south, b.south);
      north = Math.max(north, b.north);
    }
    if (![west, east, south, north].every(Number.isFinite)) return;
    fitBounds(
      [
        [west, south],
        [east, north],
      ],
      {
        padding: { top: 88, bottom: 88, left: 80, right: 80 },
        maxZoom: 15,
        duration: 550,
      }
    );
  }, [ready, focusTick]);

  return null;
}
