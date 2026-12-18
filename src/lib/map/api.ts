import type {
  GeoJSONSource,
  LayerSpecification,
  Map as MapLibreMap,
} from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import { getRawMap } from './instance';

/** Typ warstwy mapy dla modułów — bez importowania `maplibre-gl` w module. */
export type MapLayerSpec = LayerSpecification;

/** Pusta kolekcja GeoJSON — wspólna wartość dla źródeł warstw. */
export const EMPTY_FC: FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

export interface MapBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface MapViewport {
  bounds: MapBounds;
  zoom: number;
  center: { lat: number; lon: number };
  widthPx: number;
  heightPx: number;
  project: (lon: number, lat: number) => { x: number; y: number };
}

export interface CameraOptions {
  center?: [number, number];
  zoom?: number;
  bearing?: number;
  pitch?: number;
  duration?: number;
}

export interface FitBoundsOptions {
  padding?: { top: number; bottom: number; left: number; right: number };
  maxZoom?: number;
  duration?: number;
}

/** Źródło GeoJSON: utwórz lub podmień dane (bezpiecznie, gdy mapa nie istnieje). */
export function upsertGeoJsonSource(
  sourceId: string,
  data: FeatureCollection
): void {
  const map = getRawMap();
  if (!map) return;
  const existing = map.getSource(sourceId) as GeoJSONSource | undefined;
  if (existing) {
    existing.setData(data);
  } else {
    map.addSource(sourceId, { type: 'geojson', data });
  }
}

export function removeSource(sourceId: string): void {
  const map = getRawMap();
  if (!map) return;
  try {
    if (!map.getSource(sourceId)) return;
    for (const layer of map.getStyle().layers ?? []) {
      if ('source' in layer && layer.source === sourceId) {
        map.removeLayer(layer.id);
      }
    }
    map.removeSource(sourceId);
  } catch {
    // mapa mógł już zostać zniszczony
  }
}

export function removeLayer(layerId: string): void {
  const map = getRawMap();
  if (!map) return;
  try {
    if (map.getLayer(layerId)) map.removeLayer(layerId);
  } catch {
    // j.w.
  }
}

export function addLayerIfMissing(layer: MapLayerSpec): void {
  const map = getRawMap();
  if (!map) return;
  if (!map.getLayer(layer.id)) map.addLayer(layer);
}

export function setLayerPaintProperty(
  layerId: string,
  name: string,
  value: unknown
): void {
  const map = getRawMap();
  if (!map || !map.getLayer(layerId)) return;
  map.setPaintProperty(layerId, name as never, value as never);
}

export function fitBounds(
  bounds: [[number, number], [number, number]],
  options?: FitBoundsOptions
): void {
  getRawMap()?.fitBounds(bounds, options);
}

export function flyTo(options: CameraOptions): void {
  getRawMap()?.flyTo(options);
}

export function easeTo(options: CameraOptions): void {
  getRawMap()?.easeTo(options);
}

export function getMapCenter(): { lat: number; lon: number } | null {
  const map = getRawMap();
  if (!map) return null;
  const center = map.getCenter();
  return { lat: center.lat, lon: center.lng };
}

export function getZoom(): number {
  return getRawMap()?.getZoom() ?? 0;
}

export function getCanvasSize(): { width: number; height: number } {
  const map = getRawMap();
  const canvas = map?.getCanvas();
  return {
    width: canvas?.clientWidth ?? 0,
    height: canvas?.clientHeight ?? 0,
  };
}

/** Bieżący widok mapy do obliczeń siatek (bounds, zoom, rozmiar, projekcja). */
export function getViewport(): MapViewport | null {
  const map = getRawMap();
  if (!map) return null;
  const b = map.getBounds();
  const c = map.getCenter();
  const canvas = map.getCanvas();
  return {
    bounds: {
      west: b.getWest(),
      south: b.getSouth(),
      east: b.getEast(),
      north: b.getNorth(),
    },
    zoom: map.getZoom(),
    center: { lat: c.lat, lon: c.lng },
    widthPx: canvas.clientWidth || 800,
    heightPx: canvas.clientHeight || 600,
    project: (lon, lat) => {
      const p = map.project([lon, lat]);
      return { x: p.x, y: p.y };
    },
  };
}

/** Subskrypcja zmian widoku (ruch, zmiana rozmiaru, teren). Zwraca unsubscribe. */
export function onMapViewChange(handler: () => void): () => void {
  const map = getRawMap();
  if (!map) return () => {};
  map.on('move', handler);
  map.on('resize', handler);
  map.on('terrain', handler);
  return () => {
    try {
      map.off('move', handler);
      map.off('resize', handler);
      map.off('terrain', handler);
    } catch {
      // mapa mógł już zostać zniszczony
    }
  };
}

/** Rzutuje punkt geograficzny na współrzędne ekranu mapy (px). */
export function projectLngLat(
  lon: number,
  lat: number
): { x: number; y: number } | null {
  const map = getRawMap();
  if (!map) return null;
  const p = map.project([lon, lat]);
  return { x: p.x, y: p.y };
}

export interface MapAnchor {
  lat: number;
  lon: number;
  /**
   * Położenie kotwicy na ekranie w pionie: ułamek wysokości mapy **poniżej
   * środka** (0 = środek ekranu, 0.2 = 20% wysokości pod środkiem).
   */
  offsetYRatio?: number;
}

let anchorTarget: MapAnchor | null = null;
let anchorHandler: (() => void) | null = null;
let anchorEnforcing = false;

/**
 * Zakotwicza mapę w punkcie (np. lokalizacji użytkownika): punkt jest
 * utrzymywany w stałym miejscu ekranu (domyślnie środek; `offsetYRatio`
 * pozwala przesunąć go w dół, np. na dolną część pionowej osi celownika).
 * Obrót, przechył i zoom działają wokół tego punktu, a pan jest zablokowany
 * (każde przesunięcie jest korygowane przez `jumpTo`). `null` zdejmuje kotwicę.
 */
export function setMapAnchor(anchor: MapAnchor | null): void {
  const map = getRawMap();
  if (map && anchorHandler) {
    try {
      map.off('move', anchorHandler);
    } catch {
      // mapa mógł już zostać zniszczony
    }
  }
  anchorHandler = null;
  anchorTarget = anchor
    ? {
        lat: anchor.lat,
        lon: anchor.lon,
        offsetYRatio: anchor.offsetYRatio ?? 0,
      }
    : null;
  if (!map) return;
  if (!anchorTarget) {
    map.dragPan?.enable();
    return;
  }
  map.dragPan?.disable();

  const target = anchorTarget;
  const applyAnchor = () => {
    const canvas = map.getCanvas();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 4 || height < 4) return;

    // Najpierw ustaw środek blisko kotwicy (stabilny start także z daleka,
    // np. gdy lokalizacja użytkownika jest poza bieżącym widokiem).
    const c = map.getCenter();
    if (
      Math.abs(c.lat - target.lat) > 0.5 ||
      Math.abs(c.lng - target.lon) > 0.5
    ) {
      map.jumpTo({ center: [target.lon, target.lat] });
    }

    const desiredX = width / 2;
    const desiredY = height / 2 + (target.offsetYRatio ?? 0) * height;

    // Dosuwa środek kamery tak, aby kotwica trafiła w żądany punkt ekranu
    // (unproject uwzględnia obrót, przechył i zoom, więc korekta działa w 3D).
    for (let i = 0; i < 4; i++) {
      const p = map.project([target.lon, target.lat]);
      const dx = desiredX - p.x;
      const dy = desiredY - p.y;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) break;
      const next = map.unproject([width / 2 - dx, height / 2 - dy]);
      if (!Number.isFinite(next.lat) || !Number.isFinite(next.lng)) break;
      map.jumpTo({ center: [next.lng, next.lat] });
    }
  };

  // Pierwsze ustawienie kotwicy przed podpięciem nasłuchu (bez pętli zdarzeń).
  anchorEnforcing = true;
  try {
    applyAnchor();
  } finally {
    anchorEnforcing = false;
  }

  const enforce = () => {
    if (anchorEnforcing || anchorTarget !== target) return;
    anchorEnforcing = true;
    try {
      applyAnchor();
    } finally {
      anchorEnforcing = false;
    }
  };
  anchorHandler = enforce;
  map.on('move', enforce);
}

export function queryElevationAt(lat: number, lon: number): number | null {
  const map: MapLibreMap | null = getRawMap();
  if (!map) return null;
  try {
    const value = map.queryTerrainElevation([lon, lat]);
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}
