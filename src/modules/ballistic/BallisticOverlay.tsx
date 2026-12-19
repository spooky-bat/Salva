import { useEffect } from 'react';
import type {
  Feature,
  FeatureCollection,
  LineString,
  Point,
  Polygon,
} from 'geojson';
import { useLocationStore } from '@/lib/contracts/location';
import {
  FLIGHT_LEAD_COLOR_HEX,
  useAppearanceStore,
} from '@/lib/contracts/appearance';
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
import {
  clearPickHandler,
  setPickHandler,
  useMapRuntime,
} from '@/lib/map/runtime';
import { useBallisticStore } from './store';
import {
  computeDispersionRadiusM,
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
      // Kolor z Ustawień → Wygląd (ten sam co linia wiodąca w locie).
      'line-color': '#666666',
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
      // W locie płaska linia wiodąca ma kolor z Ustawień → Wygląd (domyślnie
      // ciemny szary); biała robi się po uderzeniu (pełna linia strzału).
      'line-color': '#666666',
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
  const target = useBallisticStore((s) => s.target);
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const latest = useBallisticStore((s) => s.salvos[0] ?? null);
  const flight = useBallisticStore((s) => s.flight);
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
  const flightLeadColor = useAppearanceStore((s) => s.flightLeadColor);
  const mapStyle = useAppearanceStore((s) => s.mapStyle);
  const lightMap = mapStyle === 'light';
  // Na jasnej mapie lot pocisku rysujemy na czarno (czarna linia w powietrzu).
  const flightLeadHex = lightMap
    ? '#000000'
    : FLIGHT_LEAD_COLOR_HEX[flightLeadColor] ?? '#666666';

  // Tryb Ostrzał = trwałe wskazywanie środkiem widoku (celownik od razu).
  // Wyjście z trybu usuwa handler i rysunek ostatniej salwy.
  useEffect(() => {
    if (!modeActive) {
      clearPickHandler('ballistic');
      useBallisticStore.getState().dismissSalvo();
      useBallisticStore.getState().cancelFlight();
      return;
    }
    setPickHandler(
      'ballistic',
      (lat, lon) => {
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
        mode: 'center',
        validateCenter: isCenterInRange,
        stayActive: true,
        showBanner: false,
      }
    );
    return () => clearPickHandler('ballistic');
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

  // Kolor płaskiej linii wiodącej i przerywanego śladu w locie
  // (Ustawienia → Wygląd); na jasnej mapie zawsze czarny dla kontrastu.
  // Pełna linia strzału po uderzeniu też jest czarna na jasnej mapie.
  useEffect(() => {
    if (!ready) return;
    for (const layerId of [
      'salva-ballistic-flight-lead',
      'salva-ballistic-flight-trail',
    ]) {
      setLayerPaintProperty(layerId, 'line-color', flightLeadHex);
    }
    setLayerPaintProperty(
      'salva-ballistic-shot-line',
      'line-color',
      lightMap ? '#000000' : '#ffffff'
    );
  }, [ready, flightLeadHex, lightMap]);

  // Wyłączenie animacji w trakcie lotu kończy go natychmiast (trafienie + wynik).
  useEffect(() => {
    if (flight && !projectileAnimation) {
      useBallisticStore.getState().completeFlight();
    }
  }, [flight, projectileAnimation]);

  // Animacja lotu: wiodąca długa kreska + przerywany ślad za nią.
  // Punkt trafienia jest wylosowany, ale niewidoczny aż do uderzenia.
  useEffect(() => {
    if (!ready) return;
    if (!flight) {
      upsertGeoJsonSource(FLIGHT_SOURCE_ID, EMPTY_FC);
      return;
    }
    const { salvo, startedAt, durationMs } = flight;
    const shooter = salvo.shooter;
    const impact = salvo.impact;
    const totalDistance = distanceM(shooter, impact);
    const bearing = azimuthDeg(shooter, impact);
    const pointAt = (p: number): { lat: number; lon: number } => {
      if (p <= 0) return shooter;
      if (p >= 1) return impact;
      return destinationPoint(shooter, bearing, totalDistance * p);
    };

    let raf = 0;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const now = platform.clock.now();
      const p = Math.min(
        1,
        Math.max(0, (now - startedAt) / Math.max(1, durationMs))
      );
      if (p >= 1) {
        upsertGeoJsonSource(FLIGHT_SOURCE_ID, EMPTY_FC);
        useBallisticStore.getState().completeFlight();
        return;
      }
      const current = pointAt(p);
      const leadStart = pointAt(Math.max(0, p - FLIGHT_LEAD_FRACTION));
      const features: Feature<LineString, { kind: string }>[] = [];
      if (p > 0) {
        features.push({
          type: 'Feature',
          properties: { kind: 'flight-trail' },
          geometry: {
            type: 'LineString',
            coordinates: [
              [shooter.lon, shooter.lat],
              [current.lon, current.lat],
            ],
          },
        });
        features.push({
          type: 'Feature',
          properties: { kind: 'flight-lead' },
          geometry: {
            type: 'LineString',
            coordinates: [
              [leadStart.lon, leadStart.lat],
              [current.lon, current.lat],
            ],
          },
        });
      }
      upsertGeoJsonSource(FLIGHT_SOURCE_ID, {
        type: 'FeatureCollection',
        features,
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [ready, flight]);

  return <FlightArcOverlay />;
}
