import {
  MercatorCoordinate,
  type GeoJSONSource,
  type LayerSpecification,
  type Map as MapLibreMap,
} from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import { destinationPoint, distanceM } from '../geo/geometry';
import { getRawMap } from './instance';

/** Typ warstwy mapy dla modułów — bez importowania `maplibre-gl` w module. */
export type MapLayerSpec = LayerSpecification;

/** Pusta kolekcja GeoJSON — wspólna wartość dla źródeł warstw. */
export const EMPTY_FC: FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

/** Domyślny widok mapy po starcie / rozpoczęciu nowej misji (Warszawa). */
export const DEFAULT_MAP_CENTER = { lat: 52.2297, lon: 21.0122 };
export const DEFAULT_MAP_ZOOM = 11;

/** Przywraca domyślny widok mapy (środek, zoom, brak przechyłu i obrotu). */
export function resetMapView(): void {
  const map = getRawMap();
  if (!map) return;
  try {
    map.jumpTo({
      center: [DEFAULT_MAP_CENTER.lon, DEFAULT_MAP_CENTER.lat],
      zoom: DEFAULT_MAP_ZOOM,
      pitch: 0,
      bearing: 0,
    });
  } catch {
    // Mapa może być jeszcze w trakcie inicjalizacji / została usunięta.
  }
}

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

/** Dodaje lub aktualizuje obraz wzorca (np. fill-pattern) w stylu mapy. */
export function upsertMapImage(id: string, image: ImageData): void {
  const map = getRawMap();
  if (!map) return;
  try {
    if (map.hasImage(id)) {
      map.updateImage(id, image);
    } else {
      map.addImage(id, image);
    }
  } catch {
    // Styl może się jeszcze ładować / obraz nieobsługiwany — ignorujemy.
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
   * Początkowe położenie kotwicy na ekranie w pionie przy włączaniu trybu:
   * ułamek wysokości mapy **poniżej środka** (0 = środek, 0.2 = 20% pod środkiem).
   * Później mapa jest kotwiczona odległością w terenie od lokalizacji do środka.
   */
  offsetYRatio?: number;
}

let anchorTarget: MapAnchor | null = null;
let anchorCleanup: (() => void) | null = null;
let anchorEnforce: (() => void) | null = null;
let anchorEnforcing = false;
/** Ostatni środek ustawiony przez korektę kotwicy (do ignorowania własnych zdarzeń `move`). */
let anchorAppliedCenter: { lat: number; lng: number } | null = null;
/**
 * Odległość w terenie (m) od lokalizacji do środka mapy, wzdłuż bieżącego
 * bearingu. Kotwica jest modelowana w terenie, a nie jako punkt ekranu —
 * dzięki temu można ją wysuwać w przód dowolnie daleko (także gdy lokalizacja
 * zostaje za kamerą) i zoom nie gubi pozycji.
 */
let anchorDistanceM = 0;
/** Praktycznie nieosiągalny limit odległości kotwicy (20 000 km). */
const ANCHOR_DISTANCE_MAX_M = 20000000;

/**
 * Zakotwicza mapę w punkcie (np. lokalizacji użytkownika): środek mapy leży
 * w terenie w odległości `anchorDistanceM` od lokalizacji wzdłuż bieżącego
 * bearingu. Obrót obraca mapę wokół lokalizacji, pitch tylko pochyla kamerę,
 * zoom skaluje wokół celownika, a LPM przesuwa środek w przód/tył (zmienia
 * odległość) i obraca w poziomie. `null` zdejmuje kotwicę.
 */
export function setMapAnchor(anchor: MapAnchor | null): void {
  const map = getRawMap();

  // Kotwica już aktywna, a zmienia się tylko pozycja (np. kolejny fix GPS):
  // aktualizujemy punkt w miejscu — bez resetu odległości i bez przerywania
  // przeciągania LPM / nasłuchów.
  if (anchor && map && anchorTarget && anchorCleanup) {
    if (anchorTarget.lat !== anchor.lat || anchorTarget.lon !== anchor.lon) {
      anchorTarget.lat = anchor.lat;
      anchorTarget.lon = anchor.lon;
      anchorEnforce?.();
    }
    return;
  }

  if (anchorCleanup) {
    try {
      anchorCleanup();
    } catch {
      // mapa mógł już zostać zniszczony
    }
  }
  anchorCleanup = null;
  anchorEnforce = null;
  anchorAppliedCenter = null;
  if (anchor) {
    anchorTarget = {
      lat: anchor.lat,
      lon: anchor.lon,
      offsetYRatio: anchor.offsetYRatio ?? 0,
    };
  } else {
    anchorTarget = null;
    anchorDistanceM = 0;
  }
  if (!map) return;
  if (!anchorTarget) {
    map.dragPan?.enable();
    return;
  }
  map.dragPan?.disable();

  const target = anchorTarget;

  const rememberCenter = () => {
    const c = map.getCenter();
    anchorAppliedCenter = { lat: c.lat, lng: c.lng };
  };

  /** Jednorazowe ustawienie początkowe: lokalizacja na dolnej części pionowej osi. */
  const placeInitial = () => {
    const canvas = map.getCanvas();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 4 || height < 4) return;
    const desiredX = width / 2;
    const desiredY = height / 2 + (target.offsetYRatio ?? 0) * height;
    const anchorMerc = MercatorCoordinate.fromLngLat([target.lon, target.lat]);
    for (let i = 0; i < 4; i++) {
      const p = map.project([target.lon, target.lat]);
      const dx = desiredX - p.x;
      const dy = desiredY - p.y;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) break;
      const q = map.unproject([desiredX, desiredY]);
      const centerMerc = MercatorCoordinate.fromLngLat(map.getCenter());
      const qMerc = MercatorCoordinate.fromLngLat(q);
      const nextX = centerMerc.x + (anchorMerc.x - qMerc.x);
      const nextY = centerMerc.y + (anchorMerc.y - qMerc.y);
      if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) break;
      const next = new MercatorCoordinate(nextX, nextY).toLngLat();
      map.jumpTo({ center: [next.lng, next.lat] });
    }
    rememberCenter();
  };

  /** Środek mapy wynikający z kotwicy: lokalizacja + bearing + odległość. */
  const expectedCenter = () =>
    destinationPoint(
      { lat: target.lat, lon: target.lon },
      map.getBearing(),
      anchorDistanceM
    );

  const applyDistanceAnchor = () => {
    const next = expectedCenter();
    const c = map.getCenter();
    if (
      Math.abs(c.lat - next.lat) < 1e-9 &&
      Math.abs(c.lng - next.lon) < 1e-9
    ) {
      rememberCenter();
      return;
    }
    map.jumpTo({ center: [next.lon, next.lat] });
    rememberCenter();
  };

  const enforce = () => {
    if (anchorEnforcing || anchorTarget !== target) return;
    anchorEnforcing = true;
    try {
      applyDistanceAnchor();
    } finally {
      anchorEnforcing = false;
    }
  };
  anchorEnforce = enforce;

  let lastKnownZoom = map.getZoom();

  const onMove = () => {
    if (anchorEnforcing || anchorTarget !== target) return;
    // Zmiana zoomu nie jest panem — środek zostaje na miejscu.
    if (Math.abs(map.getZoom() - lastKnownZoom) > 1e-9) return;
    const c = map.getCenter();
    if (
      anchorAppliedCenter &&
      Math.abs(c.lat - anchorAppliedCenter.lat) < 1e-9 &&
      Math.abs(c.lng - anchorAppliedCenter.lng) < 1e-9
    ) {
      return;
    }
    enforce();
  };
  // Obrót (bearing) obraca mapę wokół lokalizacji (środek na okręgu o promieniu D).
  const onRotate = () => enforce();
  // Pitch tylko pochyla kamerę — środek mapy się nie zmienia.
  const onPitch = () => rememberCenter();
  // Zoom skaluje mapę wokół celownika — środek i odległość D bez zmian
  // (także pinch na dotyku: środek wraca na osi kotwicy).
  const onZoom = () => {
    lastKnownZoom = map.getZoom();
    enforce();
    rememberCenter();
  };
  const onResize = () => enforce();

  // Pierwsze ustawienie kotwicy przed podpięciem nasłuchu (bez pętli zdarzeń).
  anchorEnforcing = true;
  try {
    placeInitial();
    const c = map.getCenter();
    anchorDistanceM = Math.max(
      1,
      distanceM({ lat: target.lat, lon: target.lon }, { lat: c.lat, lon: c.lng })
    );
  } finally {
    anchorEnforcing = false;
  }

  map.on('move', onMove);
  map.on('rotate', onRotate);
  map.on('pitch', onPitch);
  map.on('zoom', onZoom);
  map.on('resize', onResize);

  // W trybie kotwicy lewy przycisk myszy: przesuwa mapę wzdłuż osi w przód/tył
  // (odległość od lokalizacji do środka) oraz obraca w poziomie — bez zmiany
  // kąta pochylenia (pitch należy do prawego przycisku).
  const container = map.getCanvasContainer();
  let leftDragging = false;
  let dragMoved = false;
  let suppressClick = false;
  let lastX = 0;
  let lastY = 0;

  const onMouseDown = (ev: MouseEvent) => {
    if (ev.button !== 0 || ev.ctrlKey) return;
    leftDragging = true;
    dragMoved = false;
    lastX = ev.clientX;
    lastY = ev.clientY;
    ev.preventDefault();
  };
  const applyDragDelta = (dx: number, dy: number) => {
    // Metry na piksel ekranu w środku mapy (przybliżenie Web Mercator).
    const centerLat = map.getCenter().lat;
    const mpp =
      (40075016.686 * Math.cos((centerLat * Math.PI) / 180)) /
      (512 * Math.pow(2, map.getZoom()));
    // Pionowe przeciąganie: 2x czułość bazowa + przyspieszenie przy kamerze
    // blisko horyzontu (1/cos(pitch), maks. 8x). Zmieniamy odległość kotwicy
    // w terenie — bez ograniczeń ekranowych i bez wpływu na pitch.
    const pitchRad = (map.getPitch() * Math.PI) / 180;
    const pitchScale = 2 / Math.max(0.25, Math.cos(pitchRad));
    if (dy !== 0) {
      const minDistance = mpp * 20;
      anchorDistanceM = Math.min(
        ANCHOR_DISTANCE_MAX_M,
        Math.max(minDistance, anchorDistanceM + dy * mpp * pitchScale)
      );
    }
    if (dx !== 0) {
      // Progresywna czułość obrotu: im dalej kotwica od lokalizacji, tym
      // mniej stopni na piksel (stała prędkość liniowa na okręgu); przy
      // typowym starcie (~6-8 km) zostaje 1°/px. Powyżej 50 km od lokalizacji
      // czułość spada do 0,03°/px (100 px obrotu = 3°).
      const rotationSensitivity =
        anchorDistanceM > 50000
          ? 0.03
          : Math.min(1, Math.max(0.07, 8000 / Math.max(1, anchorDistanceM)));
      const nextBearing = map.getBearing() - dx * rotationSensitivity;
      const nextCenter = destinationPoint(
        { lat: target.lat, lon: target.lon },
        nextBearing,
        anchorDistanceM
      );
      map.jumpTo({
        bearing: nextBearing,
        center: [nextCenter.lon, nextCenter.lat],
      });
    } else if (dy !== 0) {
      enforce();
    }
  };

  const onMouseMove = (ev: MouseEvent) => {
    if (!leftDragging) return;
    const dx = ev.clientX - lastX;
    const dy = ev.clientY - lastY;
    if (dx === 0 && dy === 0) return;
    if (Math.abs(dx) + Math.abs(dy) > 1) dragMoved = true;
    lastX = ev.clientX;
    lastY = ev.clientY;
    applyDragDelta(dx, dy);
  };
  const finishDrag = () => {
    if (!leftDragging) return;
    leftDragging = false;
    if (dragMoved) {
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 0);
    }
  };
  const onMouseUp = () => finishDrag();

  // Dotyk (telefon/tablet): jeden palec przesuwa/obraca wokół kotwicy tak
  // jak lewy przycisk myszy; dwa palce (pinch/rotate/pitch) obsługuje MapLibre,
  // a nasz pojedynczy drag jest wtedy anulowany.
  const onTouchStart = (ev: TouchEvent) => {
    if (ev.touches.length !== 1) {
      leftDragging = false;
      dragMoved = false;
      return;
    }
    const t = ev.touches[0];
    leftDragging = true;
    dragMoved = false;
    lastX = t.clientX;
    lastY = t.clientY;
  };
  const onTouchMove = (ev: TouchEvent) => {
    if (!leftDragging || ev.touches.length !== 1) return;
    const t = ev.touches[0];
    const dx = t.clientX - lastX;
    const dy = t.clientY - lastY;
    if (dx === 0 && dy === 0) return;
    if (Math.abs(dx) + Math.abs(dy) > 1) dragMoved = true;
    lastX = t.clientX;
    lastY = t.clientY;
    ev.preventDefault();
    applyDragDelta(dx, dy);
  };
  const onTouchEnd = (ev: TouchEvent) => {
    if (ev.touches.length === 0) {
      finishDrag();
    } else {
      leftDragging = false;
      dragMoved = false;
    }
  };
  const onClickCapture = (ev: MouseEvent) => {
    if (!suppressClick) return;
    suppressClick = false;
    ev.stopPropagation();
    ev.preventDefault();
  };
  // Zoom kółkiem myszy w trybie kotwicy: skalujemy widok wokół kotwicy
  // (nie przesuwamy środka pod kursor — korekta utrzymuje lokalizację na osi).
  const scrollZoomWasEnabled = map.scrollZoom?.isEnabled?.() ?? false;
  map.scrollZoom?.disable();
  const onWheel = (ev: WheelEvent) => {
    ev.preventDefault();
    const rawDelta = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
    const deltaZoom = Math.max(-2, Math.min(2, -rawDelta * 0.004));
    if (deltaZoom === 0) return;
    // Zoom wokół środka ekranu (kierunku patrzenia / celownika): środek mapy
    // zostaje na miejscu, zmienia się tylko skala — bez „unoszenia” kamery.
    map.jumpTo({ zoom: map.getZoom() + deltaZoom });
  };

  container.addEventListener('mousedown', onMouseDown);
  container.addEventListener('click', onClickCapture, true);
  container.addEventListener('wheel', onWheel, { passive: false });
  container.addEventListener('touchstart', onTouchStart, { passive: false });
  container.addEventListener('touchmove', onTouchMove, { passive: false });
  container.addEventListener('touchend', onTouchEnd, { passive: false });
  container.addEventListener('touchcancel', onTouchEnd, { passive: false });
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  anchorCleanup = () => {
    map.off('move', onMove);
    map.off('rotate', onRotate);
    map.off('pitch', onPitch);
    map.off('zoom', onZoom);
    map.off('resize', onResize);
    container.removeEventListener('mousedown', onMouseDown);
    container.removeEventListener('click', onClickCapture, true);
    container.removeEventListener('wheel', onWheel);
    container.removeEventListener('touchstart', onTouchStart);
    container.removeEventListener('touchmove', onTouchMove);
    container.removeEventListener('touchend', onTouchEnd);
    container.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    if (scrollZoomWasEnabled) map.scrollZoom?.enable();
  };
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
