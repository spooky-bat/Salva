import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Crosshair, Mountain } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useLocationStore } from '@/lib/contracts/location';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import {
  getCursorObserver,
  getObserverAzimuthMenuInfo,
  openContextMenu,
} from '@/lib/contracts/contextMenu';
import { applyDemStyle, applyMapStyle, buildBaseStyle } from '@/lib/map/layers';
import {
  applyOfflineTileMode,
  registerOfflineTileProtocol,
} from '@/lib/map/offlineTiles';
import { useOfflineMapStore } from '@/lib/contracts/offlineMap';
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  queryElevationAt,
  resetMapView,
  setMapAnchor,
} from '@/lib/map/api';
import { useSessionsStore } from '@/lib/contracts/sessions';
import {
  setMapBearing,
  setMapCenter,
  setMapInstance,
  setMapReady,
  useMapRuntime,
} from '@/lib/map/runtime';

const INITIAL_CENTER: [number, number] = [
  DEFAULT_MAP_CENTER.lon,
  DEFAULT_MAP_CENTER.lat,
];
const INITIAL_ZOOM = DEFAULT_MAP_ZOOM;
const PITCH_3D = 62;
const BEARING_3D = -20;
const TERRAIN_EXAGGERATION = 1.15;

export function MapStage() {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapPerformanceMode = useAppearanceStore((s) => s.mapPerformanceMode);
  const mapStyle = useAppearanceStore((s) => s.mapStyle);
  const offlineMapMode = useOfflineMapStore((s) => s.mode);
  const activeSessionId = useSessionsStore((s) => s.activeId);
  const mapReady = useMapRuntime((s) => s.ready);
  /** Widok 3D = teren włączony (siatki układają się po rzeźbie); 2D = płaska mapa. */
  const [terrainOn, setTerrainOn] = useState(
    () => !useAppearanceStore.getState().mapPerformanceMode
  );
  const [tilted, setTilted] = useState(false);
  const userPosition = useLocationStore((s) => s.position);
  const prevSessionRef = useRef(activeSessionId);

  const applyTerrain = (map: maplibregl.Map, on: boolean) => {
    try {
      map.setTerrain(
        on
          ? { source: 'terrarium-terrain', exaggeration: TERRAIN_EXAGGERATION }
          : null
      );
    } catch {
      // Brak DEM — mapa działa dalej jako 2D.
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Jawna ścieżka workera z public/ — Vite nie przepisuje import.meta.url w pre-bundlowanym pakiecie.
    maplibregl.setWorkerUrl(
      `${window.location.origin}/maplibre-gl-worker.mjs`
    );
    registerOfflineTileProtocol();

    const { mapPerformanceMode: performanceMode, mapStyle: initialMapStyle } =
      useAppearanceStore.getState();
    const map = new maplibregl.Map({
      container,
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      pitch: 0,
      bearing: 0,
      maxPitch: performanceMode ? 0 : 75,
      dragRotate: !performanceMode,
      pitchWithRotate: !performanceMode,
      touchPitch: !performanceMode,
      // Tryb oszczędny: ograniczamy rozdzielczość renderowania (WebView / słabe urządzenia).
      pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
      attributionControl: false,
      style: buildBaseStyle({ performanceMode, mapStyle: initialMapStyle }),
    });
    mapRef.current = map;
    map.touchZoomRotate.enableRotation();

    let lastReadout = 0;
    const updateReadout = () => {
      const now = performance.now();
      if (now - lastReadout < 110) return;
      lastReadout = now;
      const center = map.getCenter();
      setMapCenter(
        center.lat,
        center.lng,
        queryElevationAt(center.lat, center.lng)
      );
    };

    map.on('error', () => {
      // Brak zasięgu / chwilowy błąd kafli nie może wywalać mapy.
    });

    const updateBearing = () => setMapBearing(map.getBearing());

    map.on('load', () => {
      applyTerrain(map, !useAppearanceStore.getState().mapPerformanceMode);
      setMapInstance(map);
      setMapReady(true);
      updateReadout();
      updateBearing();
    });

    map.on('rotate', updateBearing);
    map.on('move', updateReadout);
    map.on('zoomend', updateReadout);
    // Wysokość z DEM przychodzi po załadowaniu kafli — odczytaj ponownie po uspokojeniu mapy.
    map.on('idle', updateReadout);
    map.on('terrain', updateReadout);

    // Wybór punktów odbywa się wyłącznie kursorem (środek widoku) — brak
    // zaznaczania kliknięciem/tapnięciem mapy.

    // Prawy przycisk na mapie lub obiekcie mapowym (obiekty są w canvasie)
    // otwiera menu kontekstowe; gdy celownik jest nad obserwatorem — menu obserwatora.
    const openAzimuthMenuAtCenter = (): boolean => {
      const info = getObserverAzimuthMenuInfo();
      if (!info) return false;
      const canvas = map.getCanvas();
      const center = map.getCenter();
      openContextMenu({
        x: canvas.clientWidth / 2,
        y: canvas.clientHeight / 2,
        lat: center.lat,
        lon: center.lng,
        azimuthObserverId: info.observerId,
        azimuthAnchorActive: info.anchorToObserver,
      });
      return true;
    };
    const openObserverMenuAtCenter = (): boolean => {
      const observer = getCursorObserver();
      if (!observer) return false;
      const canvas = map.getCanvas();
      const center = map.getCenter();
      openContextMenu({
        x: canvas.clientWidth / 2,
        y: canvas.clientHeight / 2,
        lat: center.lat,
        lon: center.lng,
        observerId: observer.id,
      });
      return true;
    };
    const handleContextMenu = (e: maplibregl.MapMouseEvent) => {
      e.preventDefault();
      if (openAzimuthMenuAtCenter()) return;
      if (openObserverMenuAtCenter()) return;
      openContextMenu({
        x: e.point.x,
        y: e.point.y,
        lat: e.lngLat.lat,
        lon: e.lngLat.lng,
      });
    };
    map.on('contextmenu', handleContextMenu);

    // Długie przytrzymanie (long-tap) na mapie: gdy celownik jest nad
    // obserwatorem, otwiera menu obserwatora (PPM działa analogicznie).
    let longPressTimer: number | null = null;
    let pressStart: { x: number; y: number; pointerId: number } | null = null;
    const cancelLongPress = () => {
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
      pressStart = null;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cancelLongPress();
      pressStart = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
      longPressTimer = window.setTimeout(() => {
        longPressTimer = null;
        if (!pressStart) return;
        pressStart = null;
        if (!openAzimuthMenuAtCenter()) openObserverMenuAtCenter();
      }, 550);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pressStart || pressStart.pointerId !== e.pointerId) return;
      if (
        Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > 10
      ) {
        cancelLongPress();
      }
    };
    const onPointerUp = () => cancelLongPress();
    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointercancel', onPointerUp);
    container.addEventListener('pointerleave', onPointerUp);

    // Mapa zwęża się/rozszerza, gdy otwiera się szuflada lub pasek boczny —
    // MapLibre musi przeliczyć rozmiar kontenera.
    const resizeObserver = new ResizeObserver(() => {
      try {
        map.resize();
      } catch {
        // mapa mogła zostać już usunięta
      }
      updateReadout();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      cancelLongPress();
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
      container.removeEventListener('pointerleave', onPointerUp);
      map.off('contextmenu', handleContextMenu);
      map.off('rotate', updateBearing);
      setMapReady(false);
      setMapAnchor(null);
      setMapInstance(null);
      mapRef.current = null;
      map.remove();
    };
  }, []);

  // Zmiana stylu renderowania podkładu mapy (Ustawienia → Wygląd) — na żywo.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    applyMapStyle(map, mapStyle);
  }, [mapStyle, mapReady]);

  // Zmiana trybu kafelków (online/hybryda/offline) — przeładuj kafle OSM.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    applyOfflineTileMode(map, offlineMapMode);
  }, [offlineMapMode, mapReady]);

  // Nowa misja / przełączenie sesji: czysty widok mapy wg ustawień.
  useEffect(() => {
    if (prevSessionRef.current === activeSessionId) return;
    prevSessionRef.current = activeSessionId;
    setTilted(false);
    const map = mapRef.current;
    const initialTerrain = !useAppearanceStore.getState().mapPerformanceMode;
    setTerrainOn(initialTerrain);
    if (!map || !mapReady) return;
    applyTerrain(map, initialTerrain);
    resetMapView();
    // applyTerrain zależy tylko od mapy/ustawienia — wystarczy reakcja na sesję.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSessionId, mapReady]);

  // Przełączanie trybu oszczędnego mapy na żywo (bez restartu mapy):
  // włączony → 2D bez terenu, DEM i hillshade (zero pobierania Terrarium), bez pitchu;
  // wyłączony → przywraca źródła DEM, hillshade i normalny teren 3D.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (mapPerformanceMode) {
      try {
        map.setTerrain(null);
      } catch {
        // brak terenu
      }
      applyDemStyle(map, false);
      try {
        map.setMaxPitch(0);
      } catch {
        // mapa mogła zostać usunięta
      }
      setTilted(false);
      setTerrainOn(false);
      map.easeTo({ pitch: 0, bearing: 0, duration: 400 });
    } else {
      applyDemStyle(map, true);
      setTerrainOn(true);
      setTilted(false);
      applyTerrain(map, true);
      try {
        map.setMaxPitch(75);
      } catch {
        // mapa mogła zostać usunięta
      }
    }
  }, [mapPerformanceMode, mapReady]);

  const handleCenterOnLocation = () => {
    const map = mapRef.current;
    if (!map || !userPosition) return;
    map.easeTo({
      center: [userPosition.lon, userPosition.lat],
      duration: 450,
    });
  };

  const handleToggleTilt = () => {
    const map = mapRef.current;
    if (!map || mapPerformanceMode) return;
    const next = !tilted;
    if (next) {
      // Włączenie góry: widok 3D (teren) + przechył; z płaskiego 2D teren wraca.
      if (!terrainOn) {
        setTerrainOn(true);
        applyTerrain(map, true);
      }
      setTilted(true);
      map.easeTo({ pitch: PITCH_3D, bearing: BEARING_3D, duration: 650 });
    } else {
      // Odznaczenie góry = wyjście z widoku 3D → automatycznie płaski widok 2D.
      setTilted(false);
      setTerrainOn(false);
      applyTerrain(map, false);
      map.easeTo({ pitch: 0, bearing: 0, duration: 650 });
    }
  };

  const handleToggleDimension = () => {
    const map = mapRef.current;
    if (!map || mapPerformanceMode) return;
    const nextTerrainOn = !terrainOn;
    setTerrainOn(nextTerrainOn);
    // Przejście do 2D: bez terenu, prosto z góry i na północ.
    // Przejście do 3D: teren wraca, widok zostaje z góry (siatki po rzeźbie).
    setTilted(false);
    applyTerrain(map, nextTerrainOn);
    map.easeTo({ pitch: 0, bearing: 0, duration: 550 });
  };

  return (
    <div
      className="absolute inset-0 z-0"
      aria-label={t('map.title')}
      data-map-performance={mapPerformanceMode ? 'on' : 'off'}
    >
      {/* Kontener MapLibre — osobny od nakładek, żeby CSS biblioteki nie nadpisywał pozycjonowania */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Centrowanie widoku na lokalizacji użytkownika (GPS lub mock) — lewy dolny róg mapy */}
      <button
        type="button"
        onClick={handleCenterOnLocation}
        disabled={!userPosition}
        title={t('map.centerOnLocation')}
        aria-label={t('map.centerOnLocation')}
        data-map-center-location
        className="pointer-events-auto absolute left-3 bottom-[calc(env(safe-area-inset-bottom,0px)+16px)] z-20 flex h-11 w-11 cursor-pointer items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--text-primary)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Crosshair className="h-[30px] w-[30px] shrink-0" />
      </button>

      {/* Przyciski mapy */}
      <div className="pointer-events-auto absolute right-3 bottom-[52px] z-20 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleToggleTilt}
          disabled={mapPerformanceMode}
          title={t('map.pitch3d')}
          aria-label={t('map.pitch3d')}
          aria-pressed={tilted}
          data-map-pitch3d
          className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
            tilted
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-elevated)]/90 backdrop-blur border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
          }`}
        >
          <Mountain className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleToggleDimension}
          disabled={mapPerformanceMode}
          title={terrainOn ? t('map.switchTo2d') : t('map.switchTo3d')}
          aria-label={terrainOn ? t('map.switchTo2d') : t('map.switchTo3d')}
          aria-pressed={terrainOn}
          data-map-mode={terrainOn ? '3d' : '2d'}
          className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] border flex items-center justify-center font-mono text-xs font-semibold leading-none transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
            terrainOn
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-elevated)]/90 backdrop-blur border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
          }`}
        >
          {terrainOn ? t('map.mode3dShort') : t('map.mode2dShort')}
        </button>
      </div>

      {/* Atrybucja + numer wersji (zawsze widoczny, niezależnie od trybu) */}
      <div className="pointer-events-none absolute right-2 bottom-[env(safe-area-inset-bottom)] z-10 mb-1 flex items-center gap-1 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/85 px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
        <span data-app-version className="tabular-nums text-[var(--text-secondary)]">
          v{typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0'}
        </span>
        <span aria-hidden="true">·</span>
        <span>{t('map.attribution')}</span>
      </div>
    </div>
  );
}
