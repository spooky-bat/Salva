import { useEffect } from 'react';
import type {
  Feature,
  FeatureCollection,
  LineString,
  Point,
  Polygon,
} from 'geojson';
import type { LayerSpecification } from 'maplibre-gl';
import { useLocationStore } from '@/lib/contracts/location';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import {
  circleBounds,
  circlePolygonRing,
  distanceM,
} from '@/lib/geo/geometry';
import { t } from '@/lib/i18n';
import {
  EMPTY_FC,
  removeLayerSafe,
  removeSourceSafe,
  upsertGeoJsonSource,
} from '@/lib/map/layers';
import {
  clearPickHandler,
  setPickHandler,
  useMapRuntime,
} from '@/lib/map/runtime';
import { useBallisticStore } from './store';
import { getFireSupportProfile, isInRange } from './fireSupport';

const SOURCE_ID = 'salva-ballistic';
const RANGE_OUTER_STEPS = 128;
const RANGE_INNER_STEPS = 96;

/**
 * Czy środek widoku (kandydat na cel) leży w zasięgu aktywnego środka
 * ogniowego względem pozycji własnej (GPS lub mock). Bez pozycji — brak
 * ograniczenia (nie da się wtedy i tak oddać strzału).
 */
function isCenterInRange(lat: number, lon: number): boolean {
  const shooter = useLocationStore.getState().position;
  if (!shooter) return true;
  const profile = getFireSupportProfile(
    useBallisticStore.getState().fireSupport
  );
  return isInRange(profile, distanceM(shooter, { lat, lon }));
}

const LAYERS: LayerSpecification[] = [
  {
    id: 'salva-ballistic-range-fill',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'range-fill'],
    paint: { 'fill-color': '#0a0a0a', 'fill-opacity': 0.01 },
  },
  {
    id: 'salva-ballistic-range-outer',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'range-outer'],
    paint: {
      'line-color': '#000000',
      'line-opacity': 0.9,
      'line-width': 2,
    },
  },
  {
    id: 'salva-ballistic-range-inner',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'range-inner'],
    paint: {
      'line-color': '#000000',
      'line-opacity': 0.9,
      'line-width': 2,
    },
  },
  {
    id: 'salva-ballistic-area-fill',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'target-area'],
    paint: { 'fill-color': '#3fb950', 'fill-opacity': 0.18 },
  },
  {
    id: 'salva-ballistic-area-outline',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'target-outline'],
    paint: {
      'line-color': '#3fb950',
      'line-opacity': 0.9,
      'line-width': 1.6,
      'line-dasharray': [3, 2],
    },
  },
  {
    id: 'salva-ballistic-shot-line',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'shot-line'],
    paint: {
      'line-color': '#ededed',
      'line-opacity': 0.9,
      'line-width': 2,
      'line-dasharray': [1.6, 1.2],
    },
  },
  {
    id: 'salva-ballistic-center',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'target-center'],
    paint: {
      'circle-radius': 4,
      'circle-color': '#3fb950',
      'circle-stroke-color': '#0a0a0a',
      'circle-stroke-width': 1.5,
    },
  },
  {
    id: 'salva-ballistic-impact',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'impact'],
    paint: {
      'circle-radius': 6.5,
      'circle-color': '#f87171',
      'circle-stroke-color': '#0a0a0a',
      'circle-stroke-width': 2,
    },
  },
];

export function BallisticOverlay() {
  const map = useMapRuntime((s) => s.map);
  const ready = useMapRuntime((s) => s.ready);
  const modeActive = useFireModeStore((s) => s.active);
  const showSalvo = useBallisticStore((s) => s.showSalvo);
  const target = useBallisticStore((s) => s.target);
  const radiusM = useBallisticStore((s) => s.radiusM);
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const latest = useBallisticStore((s) => s.salvos[0] ?? null);
  const position = useLocationStore((s) => s.position);
  const rangeRingAlwaysVisible = useAppearanceStore(
    (s) => s.rangeRingAlwaysVisible
  );

  // Tryb Ostrzał = trwałe wskazywanie środkiem widoku (celownik od razu).
  // Wyjście z trybu usuwa handler i rysunek ostatniej salwy.
  useEffect(() => {
    if (!modeActive) {
      clearPickHandler('ballistic');
      useBallisticStore.getState().dismissSalvo();
      return;
    }
    setPickHandler(
      'ballistic',
      (lat, lon) => {
        // Poza zasięgiem: nie zaznaczaj celu.
        if (!isCenterInRange(lat, lon)) return false;

        useBallisticStore.getState().setTarget({ lat, lon });

        // Pokaż obszar celu (i stanowisko, jeśli jest bliżej) w jednym widoku.
        const currentMap = useMapRuntime.getState().map;
        if (currentMap) {
          const area = circleBounds(
            { lat, lon },
            useBallisticStore.getState().radiusM
          );
          const shooter = useLocationStore.getState().position;
          const west = Math.min(area.west, shooter?.lon ?? area.west);
          const east = Math.max(area.east, shooter?.lon ?? area.east);
          const south = Math.min(area.south, shooter?.lat ?? area.south);
          const north = Math.max(area.north, shooter?.lat ?? area.north);
          currentMap.fitBounds(
            [
              [west, south],
              [east, north],
            ],
            {
              padding: { top: 88, bottom: 88, left: 80, right: 80 },
              maxZoom: 17,
              duration: 650,
            }
          );
        }
        return true;
      },
      {
        hint: t('ballistic.targetPickActive'),
        mode: 'center',
        validateCenter: isCenterInRange,
        stayActive: true,
        showBanner: false,
      }
    );
    return () => clearPickHandler('ballistic');
  }, [modeActive]);

  useEffect(() => {
    if (!map || !ready) return;
    upsertGeoJsonSource(map, SOURCE_ID, EMPTY_FC);
    for (const layer of LAYERS) {
      if (!map.getLayer(layer.id)) map.addLayer(layer);
    }
    return () => {
      for (const layer of LAYERS) removeLayerSafe(map, layer.id);
      removeSourceSafe(map, SOURCE_ID);
    };
  }, [map, ready]);

  useEffect(() => {
    if (!map || !ready) return;

    const features: Array<
      Feature<Point | LineString | Polygon, { kind: string }>
    > = [];

    // Pierścień zasięgu: stale na mapie, gdy włączona jest stała widoczność
    // (Ustawienia → Ogólne), albo tylko w trybie celowania przy wyłączonej.
    // Centrum = pozycja własna z kontraktu lokalizacji (GPS albo mock).
    const showRangeRing = Boolean(
      position && (rangeRingAlwaysVisible || modeActive)
    );
    if (showRangeRing && position) {
      const profile = getFireSupportProfile(fireSupport);
      const outer = circlePolygonRing(
        position,
        profile.maxRangeM,
        RANGE_OUTER_STEPS
      );
      const inner = circlePolygonRing(
        position,
        profile.minRangeM,
        RANGE_INNER_STEPS
      );
      features.push({
        type: 'Feature',
        properties: { kind: 'range-fill' },
        geometry: {
          type: 'Polygon',
          coordinates: [outer, [...inner].reverse()],
        },
      });
      features.push({
        type: 'Feature',
        properties: { kind: 'range-outer' },
        geometry: { type: 'LineString', coordinates: outer },
      });
      features.push({
        type: 'Feature',
        properties: { kind: 'range-inner' },
        geometry: { type: 'LineString', coordinates: inner },
      });
    }

    // Obszar celu i rysunek ostatniej salwy tylko w trybie Ostrzał.
    if (modeActive && target) {
      const ring = circlePolygonRing(target, radiusM, 64);
      features.push({
        type: 'Feature',
        properties: { kind: 'target-area' },
        geometry: { type: 'Polygon', coordinates: [ring] },
      });
      features.push({
        type: 'Feature',
        properties: { kind: 'target-outline' },
        geometry: { type: 'LineString', coordinates: ring },
      });
      features.push({
        type: 'Feature',
        properties: { kind: 'target-center' },
        geometry: {
          type: 'Point',
          coordinates: [target.lon, target.lat],
        },
      });
    }

    if (modeActive && latest && showSalvo) {
      features.push({
        type: 'Feature',
        properties: { kind: 'shot-line' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [latest.shooter.lon, latest.shooter.lat],
            [latest.impact.lon, latest.impact.lat],
          ],
        },
      });
      features.push({
        type: 'Feature',
        properties: { kind: 'impact' },
        geometry: {
          type: 'Point',
          coordinates: [latest.impact.lon, latest.impact.lat],
        },
      });
    }

    const fc: FeatureCollection<Point | LineString | Polygon, { kind: string }> =
      { type: 'FeatureCollection', features };
    upsertGeoJsonSource(map, SOURCE_ID, fc);
  }, [
    map,
    ready,
    modeActive,
    showSalvo,
    target,
    radiusM,
    latest,
    position,
    fireSupport,
    rangeRingAlwaysVisible,
  ]);

  return null;
}
