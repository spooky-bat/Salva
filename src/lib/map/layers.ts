import type {
  LayerSpecification,
  Map as MapLibreMap,
  SourceSpecification,
  StyleSpecification,
} from 'maplibre-gl';

const OSM_SOURCE: SourceSpecification = {
  type: 'raster',
  tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
  tileSize: 256,
  attribution: '© OpenStreetMap',
  maxzoom: 19,
};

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
 * Bazowy styl: OSM raster + (opcjonalnie) Terrarium DEM + hillshade w ciemnym motywie.
 * `performanceMode: true` (tryb oszczędny mapy) pomija źródła DEM i hillshade —
 * żadne kafle Terrarium nie są pobierane.
 */
export function buildBaseStyle(
  options: { performanceMode?: boolean } = {}
): StyleSpecification {
  const performanceMode = Boolean(options.performanceMode);
  return {
    version: 8,
    sources: {
      osm: OSM_SOURCE,
      ...(performanceMode ? {} : DEM_SOURCES),
    },
    layers: [
      {
        id: 'background-fallback',
        type: 'background',
        paint: { 'background-color': '#0a0a0a' },
      },
      {
        id: 'osm-tiles',
        type: 'raster',
        source: 'osm',
        paint: {
          'raster-opacity': 0.85,
          'raster-saturation': -0.9,
          'raster-brightness-min': 0.04,
          'raster-brightness-max': 0.34,
          'raster-contrast': 0.3,
        },
      },
      ...(performanceMode ? [] : [HILLSHADE_LAYER]),
    ],
  };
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
