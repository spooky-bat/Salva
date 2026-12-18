import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Mountain, Navigation } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  buildBaseStyle,
  removeSourceSafe,
} from '@/lib/map/layers';
import {
  getActivePickHandler,
  queryElevation,
  setMapCenter,
  setMapInstance,
  setMapLastTap,
  setMapReady,
} from '@/lib/map/runtime';

const INITIAL_CENTER: [number, number] = [21.0122, 52.2297];
const INITIAL_ZOOM = 11;
const PITCH_3D = 62;
const BEARING_3D = -20;

export function MapStage() {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [is3d, setIs3d] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Jawna ścieżka workera z public/ — Vite nie przepisuje import.meta.url w pre-bundlowanym pakiecie.
    maplibregl.setWorkerUrl(
      `${window.location.origin}/maplibre-gl-worker.mjs`
    );

    const map = new maplibregl.Map({
      container,
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      pitch: 0,
      bearing: 0,
      maxPitch: 75,
      dragRotate: true,
      pitchWithRotate: true,
      touchPitch: true,
      attributionControl: false,
      style: buildBaseStyle(),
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
        queryElevation(map, center.lat, center.lng)
      );
    };

    map.on('error', () => {
      // Brak zasięgu / chwilowy błąd kafli nie może wywalać mapy.
    });

    map.on('load', () => {
      try {
        map.setTerrain({ source: 'terrarium-terrain', exaggeration: 1.15 });
      } catch {
        // Brak DEM — mapa działa dalej jako 2D.
      }
      setMapInstance(map);
      setMapReady(true);
      updateReadout();
    });

    map.on('move', updateReadout);
    map.on('zoomend', updateReadout);
    // Wysokość z DEM przychodzi po załadowaniu kafli — odczytaj ponownie po uspokojeniu mapy.
    map.on('idle', updateReadout);
    map.on('terrain', updateReadout);

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      const lat = e.lngLat.lat;
      const lon = e.lngLat.lng;
      const elevM = queryElevation(map, lat, lon);
      setMapLastTap({ lat, lon, elevM });
      const handler = getActivePickHandler();
      if (handler) handler(lat, lon, elevM);
    });

    return () => {
      setMapReady(false);
      setMapInstance(null);
      mapRef.current = null;
      removeSourceSafe(map, 'salva-location');
      map.remove();
    };
  }, []);

  const handleToggle3d = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3d;
    setIs3d(next);
    map.easeTo({
      pitch: next ? PITCH_3D : 0,
      bearing: next ? BEARING_3D : 0,
      duration: 650,
    });
  };

  const handleResetNorth = () => {
    const map = mapRef.current;
    if (!map) return;
    setIs3d(false);
    map.easeTo({ pitch: 0, bearing: 0, duration: 550 });
  };

  return (
    <div className="absolute inset-0 z-0" aria-label={t('map.title')}>
      {/* Kontener MapLibre — osobny od nakładek, żeby CSS biblioteki nie nadpisywał pozycjonowania */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Przyciski mapy */}
      <div className="pointer-events-auto absolute right-3 bottom-16 z-20 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleToggle3d}
          title={t('map.pitch3d')}
          aria-label={t('map.pitch3d')}
          aria-pressed={is3d}
          className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer ${
            is3d
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-elevated)]/90 backdrop-blur border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
          }`}
        >
          <Mountain className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetNorth}
          title={t('map.resetNorth')}
          aria-label={t('map.resetNorth')}
          className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] border bg-[var(--surface-elevated)]/90 backdrop-blur border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center transition-colors cursor-pointer"
        >
          <Navigation className="w-4 h-4" />
        </button>
      </div>

      {/* Atrybucja */}
      <div className="pointer-events-none absolute right-2 bottom-[env(safe-area-inset-bottom)] z-10 mb-1 px-1.5 py-0.5 rounded-[4px] bg-[var(--surface-elevated)]/85 border border-[var(--border-subtle)] font-mono text-[9px] text-[var(--text-muted)]">
        {t('map.attribution')}
      </div>
    </div>
  );
}
