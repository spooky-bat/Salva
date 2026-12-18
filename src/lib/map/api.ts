import {
  MercatorCoordinate,
  type GeoJSONSource,
  type LayerSpecification,
  type Map as MapLibreMap,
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
let anchorCleanup: (() => void) | null = null;
let anchorEnforce: (() => void) | null = null;
let anchorEnforcing = false;
/** Ostatni środek ustawiony przez korektę kotwicy (do ignorowania własnych zdarzeń `move`). */
let anchorAppliedCenter: { lat: number; lng: number } | null = null;
/** Aktualny pionowy offset kotwicy (ułamek wysokości pod środkiem); zachowywany przy zmianie pozycji. */
let anchorOffsetYRatio = 0;
const ANCHOR_OFFSET_MIN = 0.05;
/**
 * Maksymalny offset kotwicy pod środkiem (ułamek wysokości mapy). Wartość > 1
 * pozwala zepchnąć punkt lokalizacji pod dolny brzeg ekranu — kotwica działa
 * wtedy wirtualnie na przedłużeniu pionowej osi celownika. Limit jest
 * praktycznie nieosiągalny (100 wysokości mapy), żeby nie blokować przesuwania.
 */
const ANCHOR_OFFSET_MAX = 100;

/**
 * Zakotwicza mapę w punkcie (np. lokalizacji użytkownika): punkt jest
 * utrzymywany w stałym miejscu ekranu (domyślnie środek; `offsetYRatio`
 * pozwala przesunąć go w dół, np. na dolną część pionowej osi celownika).
 * Obrót, przechył i zoom działają wokół tego punktu, a pan jest zablokowany
 * (każde przesunięcie jest korygowane przez `jumpTo`). `null` zdejmuje kotwicę.
 */
export function setMapAnchor(anchor: MapAnchor | null): void {
  const map = getRawMap();

  // Kotwica już aktywna, a zmienia się tylko pozycja (np. kolejny fix GPS):
  // aktualizujemy punkt w miejscu — bez resetu offsetu i bez przerywania
  // przeciągania LPM / nasłuchów.
  if (anchor && map && anchorTarget && anchorCleanup) {
    if (anchorTarget.lat !== anchor.lat || anchorTarget.lon !== anchor.lon) {
      anchorTarget.lat = anchor.lat;
      anchorTarget.lon = anchor.lon;
      anchorEnforce?.();
    }
    return;
  }

  const wasActive = anchorTarget !== null;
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
    // Offset w pionie inicjujemy przy włączeniu kotwicy; przy zmianie pozycji
    // (np. kolejny fix GPS) zachowujemy wartość ustawioną przeciąganiem LPM.
    if (!wasActive) anchorOffsetYRatio = anchor.offsetYRatio ?? 0;
    anchorTarget = {
      lat: anchor.lat,
      lon: anchor.lon,
      offsetYRatio: anchorOffsetYRatio,
    };
  } else {
    anchorTarget = null;
    anchorOffsetYRatio = 0;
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

  const applyAnchor = () => {
    const canvas = map.getCanvas();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 4 || height < 4) return;

    const desiredX = width / 2;
    const desiredY = height / 2 + (target.offsetYRatio ?? 0) * height;
    const anchorMerc = MercatorCoordinate.fromLngLat([
      target.lon,
      target.lat,
    ]);

    // Dokładna korekta w jednym kroku: Q = punkt terenu pod żądanym pikselem
    // (unproject), przesunięcie kamery = P − Q w Merkatorze. Działa też przy
    // dużym przechyle (prawie poziomej kamerze), gdzie iteracje divergowały.
    // Kilka powtórzeń wyrównuje ewentualny wpływ terenu (DEM).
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

  const enforce = () => {
    if (anchorEnforcing || anchorTarget !== target) return;
    anchorEnforcing = true;
    try {
      applyAnchor();
    } finally {
      anchorEnforcing = false;
    }
  };
  anchorEnforce = enforce;

  let lastKnownZoom = map.getZoom();

  // Nasłuch obrotu/przechyłu/zoomu/zmiany rozmiaru oraz `move` dla prób panu.
  // Własne `jumpTo` zmienia tylko środek (nie emituje rotate/pitch/zoom), a jego
  // zdarzenie `move` jest ignorowane po zapamiętanym środku — brak pętli zdarzeń.
  const onMove = () => {
    if (anchorEnforcing || anchorTarget !== target) return;
    // Zmiana zoomu (kółko/pinch) jest obsługiwana przez onZoom — nie wolno
    // jej mylić z panem (wtedy kotwica „walczyła” z zoomem i mapa jechała do przodu).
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
  const onRotate = () => enforce();
  const onResize = () => enforce();
  /** Zapamiętuje aktualne położenie kotwicy na pionowej osi (bez przesuwania mapy). */
  const captureAnchorOffset = () => {
    if (anchorTarget !== target) return;
    lastKnownZoom = map.getZoom();
    const canvas = map.getCanvas();
    const height = canvas.clientHeight;
    if (height < 4) return;
    const p = map.project([target.lon, target.lat]);
    const ratio = (p.y - height / 2) / height;
    target.offsetYRatio = Math.min(ANCHOR_OFFSET_MAX, Math.max(0, ratio));
    anchorOffsetYRatio = target.offsetYRatio;
    rememberCenter();
  };
  // Pitch (prawy przycisk / gest) tylko pochyla kamerę — nie przesuwa środka
  // mapy do przodu. Lokalizacja zostaje na pionowej osi celownika (x = środek),
  // a jej wysokość na ekranie zmienia się naturalnie z perspektywą.
  const onPitch = () => captureAnchorOffset();
  // Zoom (kółko / pinch) skaluje mapę w kierunku patrzenia (wokół środka
  // ekranu = celownika) — środek mapy zostaje na miejscu, a kotwica przesuwa
  // się naturalnie po pionowej osi; zapamiętujemy nowy offset.
  const onZoom = () => captureAnchorOffset();

  // Pierwsze ustawienie kotwicy przed podpięciem nasłuchu (bez pętli zdarzeń).
  anchorEnforcing = true;
  try {
    applyAnchor();
  } finally {
    anchorEnforcing = false;
  }

  map.on('move', onMove);
  map.on('rotate', onRotate);
  map.on('pitch', onPitch);
  map.on('zoom', onZoom);
  map.on('resize', onResize);

  // W trybie kotwicy lewy przycisk myszy: chwyta mapę i przeciąga ją w naszą
  // stronę wzdłuż pionowej osi (offset kotwicy) oraz obraca w poziomie —
  // bez zmiany kąta pochylenia (pitch należy do prawego przycisku).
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
  const onMouseMove = (ev: MouseEvent) => {
    if (!leftDragging) return;
    const dx = ev.clientX - lastX;
    const dy = ev.clientY - lastY;
    if (dx === 0 && dy === 0) return;
    if (Math.abs(dx) + Math.abs(dy) > 1) dragMoved = true;
    lastX = ev.clientX;
    lastY = ev.clientY;

    const height = map.getCanvas().clientHeight || 1;
    // Pionowe przeciąganie: 2x czułość bazowa + dodatkowe przyspieszenie przy
    // kamerze blisko horyzontu (1/cos(pitch), maks. 8x), żeby mapa przesuwała
    // się swobodnie wzdłuż osi celu.
    const pitchRad = (map.getPitch() * Math.PI) / 180;
    const pitchScale = 2 / Math.max(0.25, Math.cos(pitchRad));
    const nextRatio = Math.min(
      ANCHOR_OFFSET_MAX,
      Math.max(
        ANCHOR_OFFSET_MIN,
        (target.offsetYRatio ?? 0) + (dy / height) * pitchScale
      )
    );
    const offsetChanged = nextRatio !== target.offsetYRatio;
    if (offsetChanged) {
      target.offsetYRatio = nextRatio;
      anchorOffsetYRatio = nextRatio;
    }
    if (dx !== 0) {
      // Obrót w poziomie (szybszy, 1°/px) — wywoła rotate → enforce.
      map.jumpTo({ bearing: map.getBearing() - dx });
    } else if (offsetChanged) {
      enforce();
    }
  };
  const onMouseUp = () => {
    if (!leftDragging) return;
    leftDragging = false;
    if (dragMoved) {
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 0);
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
