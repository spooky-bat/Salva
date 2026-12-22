import type {
  LayerSpecification,
  Map as MapLibreMap,
  SourceSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import {
  DEFAULT_MAP_STYLE,
  getMapStylePreset,
  type MapStyleId,
} from './mapStyles';
import {
  offlineTileTemplate,
  useOfflineMapStore,
} from '@/lib/contracts/offlineMap';

/** Źródło OSM przez protokół `salva-osm` (obsługuje tryby online/hybryda/offline). */
function buildOsmSource(): SourceSpecification {
  return {
    type: 'raster',
    tiles: [offlineTileTemplate(useOfflineMapStore.getState().mode)],
    tileSize: 256,
    attribution: '© OpenStreetMap',
    maxzoom: 19,
  };
}

/** Źródła DEM (Terrarium) — używane tylko w normalnym trybie (terrain 3D + hillshade). */
const DEM_SOURCES: Record<string, SourceSpecification> = {
  terrarium: {
    type: 'raster-dem',
    tiles: [
      'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    ],
    tileSize: 256,
    encoding: 'terrarium',
    maxzoom: 14,
    attribution: 'AWS Terrarium DEM',
  },
  // Osobne źródło dla terenu 3D — MapLibre zaleca rozdzielenie hillshade i terrain.
  'terrarium-terrain': {
    type: 'raster-dem',
    tiles: [
      'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    ],
    tileSize: 256,
    encoding: 'terrarium',
    maxzoom: 14,
    attribution: 'AWS Terrarium DEM',
  },
};

const HILLSHADE_LAYER: LayerSpecification = {
  id: 'terrain-hillshade',
  type: 'hillshade',
  source: 'terrarium',
  paint: {
    'hillshade-exaggeration': 0.48,
    'hillshade-shadow-color': '#050505',
    'hillshade-highlight-color': '#404040',
    'hillshade-accent-color': '#171717',
  },
};

/**
 * Bazowy styl: OSM raster + (opcjonalnie) Terrarium DEM + hillshade.
 * `performanceMode: true` (tryb oszczędny mapy) pomija źródła DEM i hillshade —
 * żadne kafle Terrarium nie są pobierane.
 * `mapStyle` wybiera preset renderowania podkładu (parametry raster-* + tło).
 */
export function buildBaseStyle(
  options: { performanceMode?: boolean; mapStyle?: MapStyleId } = {}
): StyleSpecification {
  const performanceMode = Boolean(options.performanceMode);
  const preset = getMapStylePreset(options.mapStyle ?? DEFAULT_MAP_STYLE);
  return {
    version: 8,
    sources: {
      osm: buildOsmSource(),
      ...(performanceMode ? {} : DEM_SOURCES),
    },
    layers: [
      {
        id: 'background-fallback',
        type: 'background',
        paint: { 'background-color': preset.background },
      },
      {
        id: 'osm-tiles',
        type: 'raster',
        source: 'osm',
        paint: {
          'raster-opacity': preset.osm.opacity,
          'raster-saturation': preset.osm.saturation,
          'raster-brightness-min': preset.osm.brightnessMin,
          'raster-brightness-max': preset.osm.brightnessMax,
          'raster-contrast': preset.osm.contrast,
          'raster-hue-rotate': preset.osm.hueRotate,
        },
      },
      ...(performanceMode ? [] : [HILLSHADE_LAYER]),
    ],
  };
}

/** Nakłada preset renderowania mapy na istniejącą mapę (na żywo, bez przeładowania stylu). */
export function applyMapStyle(map: MapLibreMap, styleId: MapStyleId): void {
  const preset = getMapStylePreset(styleId);
  try {
    map.setPaintProperty(
      'background-fallback',
      'background-color',
      preset.background
    );
    map.setPaintProperty('osm-tiles', 'raster-opacity', preset.osm.opacity);
    map.setPaintProperty(
      'osm-tiles',
      'raster-saturation',
      preset.osm.saturation
    );
    map.setPaintProperty(
      'osm-tiles',
      'raster-brightness-min',
      preset.osm.brightnessMin
    );
    map.setPaintProperty(
      'osm-tiles',
      'raster-brightness-max',
      preset.osm.brightnessMax
    );
    map.setPaintProperty('osm-tiles', 'raster-contrast', preset.osm.contrast);
    map.setPaintProperty(
      'osm-tiles',
      'raster-hue-rotate',
      preset.osm.hueRotate
    );
  } catch {
    // Styl mógł się jeszcze ładować / mapa została usunięta — ignorujemy.
  }
}

/**
 * Włącza/wyłącza elementy DEM (źródła Terrarium + warstwę hillshade) na istniejącej
 * mapie — do przełączania trybu oszczędnego na żywo bez restartu mapy.
 * Przed wyłączeniem należy zdjąć teren (`map.setTerrain(null)`).
 */
export function applyDemStyle(map: MapLibreMap, enabled: boolean): void {
  try {
    if (enabled) {
      for (const [id, source] of Object.entries(DEM_SOURCES)) {
        if (!map.getSource(id)) map.addSource(id, source);
      }
      if (!map.getLayer(HILLSHADE_LAYER.id)) map.addLayer(HILLSHADE_LAYER);
    } else {
      if (map.getLayer(HILLSHADE_LAYER.id)) {
        map.removeLayer(HILLSHADE_LAYER.id);
      }
      if (map.getSource('terrarium-terrain')) {
        map.removeSource('terrarium-terrain');
      }
      if (map.getSource('terrarium')) {
        map.removeSource('terrarium');
      }
    }
  } catch {
    // Styl mógł się jeszcze ładować / mapa została usunięta — ignorujemy.
  }
}
