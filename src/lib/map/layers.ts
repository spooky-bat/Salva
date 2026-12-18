import type { GeoJSONSource, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';

export const EMPTY_FC: FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

export function upsertGeoJsonSource(
  map: MapLibreMap,
  sourceId: string,
  data: FeatureCollection
): void {
  const existing = map.getSource(sourceId) as GeoJSONSource | undefined;
  if (existing) {
    existing.setData(data);
  } else {
    map.addSource(sourceId, { type: 'geojson', data });
  }
}

export function removeSourceSafe(map: MapLibreMap, sourceId: string): void {
  try {
    if (map.getSource(sourceId)) {
      const style = map.getStyle();
      for (const layer of style.layers ?? []) {
        if ('source' in layer && layer.source === sourceId) {
          map.removeLayer(layer.id);
        }
      }
      map.removeSource(sourceId);
    }
  } catch {
    // mapa mógł już zostać zniszczony
  }
}

export function removeLayerSafe(map: MapLibreMap, layerId: string): void {
  try {
    if (map.getLayer(layerId)) map.removeLayer(layerId);
  } catch {
    // j.w.
  }
}

/** Bazowy styl: OSM raster + Terrarium DEM + hillshade w ciemnym motywie. */
export function buildBaseStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap',
        maxzoom: 19,
      },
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
      {
        id: 'terrain-hillshade',
        type: 'hillshade',
        source: 'terrarium',
        paint: {
          'hillshade-exaggeration': 0.48,
          'hillshade-shadow-color': '#050505',
          'hillshade-highlight-color': '#404040',
          'hillshade-accent-color': '#171717',
        },
      },
    ],
  };
}
