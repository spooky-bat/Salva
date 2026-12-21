import { useEffect } from 'react';
import type {
  Feature,
  FeatureCollection,
  LineString,
  Point,
  Polygon,
} from 'geojson';
import { useLocationStore } from '@/lib/contracts/location';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import { platform } from '@/lib/platform';
import {
  azimuthDeg,
  circleBounds,
  circlePolygonRing,
  destinationPoint,
  distanceM,
} from '@/lib/geo/geometry';
import { t } from '@/lib/i18n';
import {
  EMPTY_FC,
  addLayerIfMissing,
  fitBounds,
  removeLayer,
  removeSource,
  setLayerPaintProperty,
  upsertGeoJsonSource,
  type MapLayerSpec,
} from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  clearCursorSession,
  setCursorSession,
} from '@/lib/contracts/cursor';
import { useBallisticStore } from './store';
import {
  computeDispersionRadiusM,
  computeRoutePoint,
  getFireSupportProfile,
  isInRange,
} from './fireSupport';
import { FlightArcOverlay } from './FlightArcOverlay';

const SOURCE_ID = 'salva-ballistic';
const FLIGHT_SOURCE_ID = 'salva-ballistic-flight';
const RANGE_OUTER_STEPS = 128;
const RANGE_INNER_STEPS = 96;
/** Długość wiodącej długiej kreski jako ułamek całego toru. */
const FLIGHT_LEAD_FRACTION = 0.08;
/** Szary kolor płaskiej linii lotu (wiodącej i śladu) rysowanej po mapie — w obu stylach mapy. */
const FLIGHT_MAP_LINE_COLOR = '#8c8c8c';
/** Zewnętrzny pierścień świata (hak dla zaciemnienia poza okręgiem zasięgu). */
const WORLD_RING: [number, number][] = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85],
];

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

const LAYERS: MapLayerSpec[] = [
  {
    // Zaciemnienie mapy poza pierścieniem zasięgu (Ustawienia → Wygląd).
    id: 'salva-ballistic-range-dim',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'range-dim'],
    paint: {
      'fill-color': '#000000',
      // Krycie z właściwości feature (`opacity` = procent / 100).
      'fill-opacity': ['get', 'opacity'],
    },
  },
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
    // Stożek rozrzutu: dwie linie od stanowiska do krawędzi obszaru na celu.
    id: 'salva-ballistic-dispersion-cone',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'dispersion-cone'],
    paint: {
      'line-color': '#3fb950',
      'line-opacity': 0.85,
      'line-width': 1.4,
    },
  },
  {
    id: 'salva-ballistic-shot-line',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'shot-line'],
    paint: {
      // Po uderzeniu pełna linia strzału rozjaśnia się na biało.
      'line-color': '#ffffff',
      'line-opacity': 0.95,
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
  {
    // Ślad za pociskiem: przerywana linia od stanowiska do aktualnej pozycji.
    id: 'salva-ballistic-flight-trail',
    type: 'line',
    source: FLIGHT_SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'flight-trail'],
    paint: {
      // Szara linia na mapie w czasie animacji lotu (oba style mapy).
      'line-color': FLIGHT_MAP_LINE_COLOR,
      'line-opacity': 0.85,
      'line-width': 1.8,
      'line-dasharray': [2, 1.4],
    },
  },
  {
    // Wiodąca długa kreska (pocisk) — przed nią nic nie jest rysowane.
    id: 'salva-ballistic-flight-lead',
    type: 'line',
    source: FLIGHT_SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'flight-lead'],
    paint: {
      // W locie płaska linia wiodąca jest szara na mapie (oba style mapy);
      // po uderzeniu pełna linia strzału jest biała (ciemna mapa) lub czarna (jasna).
      'line-color': FLIGHT_MAP_LINE_COLOR,
      'line-opacity': 1,
      'line-width': 4,
    },
    layout: {
      'line-cap': 'round',
    },
  },
];

export function BallisticOverlay() {
  const ready = useMapRuntime((s) => s.ready);
  const modeActive = useFireModeStore((s) => s.active);
  const showSalvo = useBallisticStore((s) => s.showSalvo);
  const storedTarget = useBallisticStore((s) => s.target);
  const hideTargetArea = useAppearanceStore((s) => s.hideTargetArea);
  // Tymczasowa opcja: ukrycie strefy ostrzału = brak aktywnego celu (rysunki, walidacja, strzał).
  const target = hideTargetArea ? null : storedTarget;
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const latest = useBallisticStore((s) => s.salvos[0] ?? null);
  const flights = useBallisticStore((s) => s.flights);
  const position = useLocationStore((s) => s.position);
  const rangeRingAlwaysVisible = useAppearanceStore(
    (s) => s.rangeRingAlwaysVisible
  );
  const projectileAnimation = useAppearanceStore(
    (s) => s.projectileAnimation
  );
  const dispersionConeVisible = useAppearanceStore(
    (s) => s.dispersionConeVisible
  );
  const rangeRingDimOutside = useAppearanceStore(
    (s) => s.rangeRingDimOutside
  );
  const rangeRingDimPercent = useAppearanceStore(
    (s) => s.rangeRingDimPercent
  );
  const mapStyle = useAppearanceStore((s) => s.mapStyle);
  const lightMap = mapStyle === 'light';

  // Tryb Ostrzał = trwałe wskazywanie środkiem widoku (celownik od razu).
  // Wyjście z trybu usuwa handler i rysunek ostatniej salwy.
  useEffect(() => {
    if (!modeActive) {
      clearCursorSession('ballistic');
      useBallisticStore.getState().dismissSalvo();
      useBallisticStore.getState().cancelFlight();
      return;
    }
    setCursorSession(
      'ballistic',
      (lat, lon) => {
        // Tymczasowo ukryta strefa: nie przyjmuj nowego celu.
        if (useAppearanceStore.getState().hideTargetArea) return false;
        // Poza zasięgiem: nie zaznaczaj celu.
        if (!isCenterInRange(lat, lon)) return false;

        useBallisticStore.getState().setTarget({ lat, lon });

        // Pokaż obszar celu (i stanowisko, jeśli jest bliżej) w jednym widoku.
        const shooter = useLocationStore.getState().position;
        const dispersionRadiusM = shooter
          ? computeDispersionRadiusM(
              getFireSupportProfile(useBallisticStore.getState().fireSupport),
              distanceM(shooter, { lat, lon })
            )
          : 0;
        const area = circleBounds({ lat, lon }, dispersionRadiusM);
        const west = Math.min(area.west, shooter?.lon ?? area.west);
        const east = Math.max(area.east, shooter?.lon ?? area.east);
        const south = Math.min(area.south, shooter?.lat ?? area.south);
        const north = Math.max(area.north, shooter?.lat ?? area.north);
        fitBounds(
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
        return true;
      },
      {
        hint: t('ballistic.targetPickActive'),
        validateCenter: isCenterInRange,
        stayActive: true,
        showBanner: false,
      }
    );
    return () => clearCursorSession('ballistic');
  }, [modeActive]);

  useEffect(() => {
    if (!ready) return;
    upsertGeoJsonSource(SOURCE_ID, EMPTY_FC);
    upsertGeoJsonSource(FLIGHT_SOURCE_ID, EMPTY_FC);
    for (const layer of LAYERS) addLayerIfMissing(layer);
    return () => {
      for (const layer of LAYERS) removeLayer(layer.id);
      removeSource(SOURCE_ID);
      removeSource(FLIGHT_SOURCE_ID);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;

    const features: Array<
      Feature<Point | LineString | Polygon, { kind: string; opacity?: number }>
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
        profile.range.maxM,
        RANGE_OUTER_STEPS
      );
      const inner = circlePolygonRing(
        position,
        profile.range.minM,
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

      // Zaciemnienie mapy poza pierścieniem (na zewnątrz okręgu maxRange
      // i wewnątrz okręgu minRange), żeby podświetlić sam pierścień.
      if (rangeRingDimOutside) {
        const opacity = rangeRingDimPercent / 100;
        features.push({
          type: 'Feature',
          properties: { kind: 'range-dim', opacity },
          geometry: {
            type: 'Polygon',
            coordinates: [WORLD_RING, [...outer].reverse()],
          },
        });
        features.push({
          type: 'Feature',
          properties: { kind: 'range-dim', opacity },
          geometry: {
            type: 'Polygon',
            coordinates: [inner],
          },
        });
      }
    }

    // Obszar celu (rozrzut zależny od odległości) i rysunek ostatniej salwy
    // tylko w trybie Ostrzał.
    if (modeActive && target) {
      const profile = getFireSupportProfile(fireSupport);
      const dispersionRadiusM = position
        ? computeDispersionRadiusM(profile, distanceM(position, target))
        : 0;
      const ring = circlePolygonRing(target, dispersionRadiusM, 64);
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

      // Stożek rozrzutu: od stanowiska do obu krawędzi obszaru na celu
      // (można wyłączyć w Ustawieniach → Ogólne).
      if (dispersionConeVisible && position && dispersionRadiusM > 0) {
        const shotBearing = azimuthDeg(position, target);
        const leftEdge = destinationPoint(
          target,
          shotBearing - 90,
          dispersionRadiusM
        );
        const rightEdge = destinationPoint(
          target,
          shotBearing + 90,
          dispersionRadiusM
        );
        for (const edge of [leftEdge, rightEdge]) {
          features.push({
            type: 'Feature',
            properties: { kind: 'dispersion-cone' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [position.lon, position.lat],
                [edge.lon, edge.lat],
              ],
            },
          });
        }
      }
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

    const fc: FeatureCollection<
      Point | LineString | Polygon,
      { kind: string; opacity?: number }
    > = { type: 'FeatureCollection', features };
    upsertGeoJsonSource(SOURCE_ID, fc);
  }, [
    ready,
    modeActive,
    showSalvo,
    target,
    latest,
    position,
    fireSupport,
    rangeRingAlwaysVisible,
    dispersionConeVisible,
    rangeRingDimOutside,
    rangeRingDimPercent,
  ]);

  // Płaskie linie lotu na mapie (wiodąca + ślad) są zawsze szare — w obu stylach
  // mapy. Pełna linia strzału po uderzeniu: biała (ciemna mapa) / czarna (jasna).
  useEffect(() => {
    if (!ready) return;
    for (const layerId of [
      'salva-ballistic-flight-lead',
      'salva-ballistic-flight-trail',
    ]) {
      setLayerPaintProperty(layerId, 'line-color', FLIGHT_MAP_LINE_COLOR);
    }
    setLayerPaintProperty(
      'salva-ballistic-shot-line',
      'line-color',
      lightMap ? '#000000' : '#ffffff'
    );
  }, [ready, lightMap]);

  // Wyłączenie animacji w trakcie lotu kończy wszystkie aktywne loty natychmiast.
  useEffect(() => {
    if (flights.length > 0 && !projectileAnimation) {
      useBallisticStore.getState().completeFlight();
    }
  }, [flights, projectileAnimation]);

  // Animacja lotu (także wielu pocisków naraz): dla każdego aktywnego lotu
  // rysujemy wiodącą długą kreskę i przerywany ślad. Punkt trafienia jest
  // wylosowany, ale niewidoczny aż do uderzenia.
  useEffect(() => {
    if (!ready) return;
    if (flights.length === 0) {
      upsertGeoJsonSource(FLIGHT_SOURCE_ID, EMPTY_FC);
      return;
    }

    let raf = 0;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const active = useBallisticStore.getState().flights;
      if (active.length === 0) {
        upsertGeoJsonSource(FLIGHT_SOURCE_ID, EMPTY_FC);
        return;
      }
      const now = platform.clock.now();
      const features: Feature<LineString, { kind: string }>[] = [];
      const finishedIds: string[] = [];

      for (const flight of active) {
        const p = Math.min(
          1,
          Math.max(0, (now - flight.startedAt) / Math.max(1, flight.durationMs))
        );
        if (p >= 1) {
          finishedIds.push(flight.salvo.id);
          continue;
        }
        if (p <= 0) continue;
        const salvo = flight.salvo;
        const profile = getFireSupportProfile(salvo.fireSupport ?? 'mortar');
        const route = salvo.route ?? profile.flight.route;
        const pointAt = (q: number): { lat: number; lon: number } =>
          computeRoutePoint(salvo.shooter, salvo.impact, q, route);

        // Przebyty ślad i odcinek wiodący próbkowane wzdłuż trasy (prosta lub fala).
        const trailCoords: [number, number][] = [];
        for (let i = 0; i <= 28; i++) {
          const pt = pointAt((p * i) / 28);
          trailCoords.push([pt.lon, pt.lat]);
        }
        const leadStartP = Math.max(0, p - FLIGHT_LEAD_FRACTION);
        const leadCoords: [number, number][] = [];
        for (let i = 0; i <= 8; i++) {
          const pt = pointAt(leadStartP + ((p - leadStartP) * i) / 8);
          leadCoords.push([pt.lon, pt.lat]);
        }
        features.push({
          type: 'Feature',
          properties: { kind: 'flight-trail' },
          geometry: { type: 'LineString', coordinates: trailCoords },
        });
        features.push({
          type: 'Feature',
          properties: { kind: 'flight-lead' },
          geometry: { type: 'LineString', coordinates: leadCoords },
        });
      }

      upsertGeoJsonSource(FLIGHT_SOURCE_ID, {
        type: 'FeatureCollection',
        features,
      });

      if (finishedIds.length > 0) {
        for (const id of finishedIds) {
          useBallisticStore.getState().completeFlight(id);
        }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [ready, flights]);

  return <FlightArcOverlay />;
}
