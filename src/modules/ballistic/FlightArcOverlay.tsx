import { useEffect, useRef } from 'react';
import { platform } from '@/lib/platform';
import {
  azimuthDeg,
  destinationPoint,
  distanceM,
} from '@/lib/geo/geometry';
import { projectLngLat } from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useBallisticStore } from './store';
import { getFireSupportProfile } from './fireSupport';

/** Liczba próbek toru (parabola i podstawa zasłony). */
const SAMPLES = 32;
/** Wysokość szczytu paraboli jako ułamek długości toru na ekranie (px). */
const ARC_HEIGHT_FACTOR = 0.35;
const ARC_MIN_HEIGHT_PX = 48;
const ARC_MAX_HEIGHT_PX = 280;
/** Długość wiodącego odcinka paraboli jako ułamek całego toru. */
const ARC_LEAD_FRACTION = 0.08;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Wysokość łuku w punkcie t ∈ [0, 1] dla zadanego kształtu (wykładnik z profilu
 * środka ogniowego): `H · (4·t·(1−t))^p`.
 * p = 1 → parabola; p < 1 → spłaszczony szczyt + stromy wzlot i opadanie.
 */
function arcHeightAt(t: number, height: number, exponent: number): number {
  const base = Math.max(0, 4 * t * (1 - t));
  return height * Math.pow(base, exponent);
}

/**
 * Wizualna (nie fizyczna) parabola lotu pocisku na półprzezroczystej
 * „zasłonie” stojącej pionowo nad osią strzału. Rysowana w SVG nad mapą,
 * rzutowana przez `projectLngLat` w każdym kroku animacji (podąża za ruchem,
 * zoomem, obrotem i przechyłem kamery). Pokazuje wyłącznie przebyty fragment
 * toru — nic przed pociskiem, więc punkt trafienia pozostaje ukryty.
 */
export function FlightArcOverlay() {
  const ready = useMapRuntime((s) => s.ready);
  const flight = useBallisticStore((s) => s.flight);
  const mapStyle = useAppearanceStore((s) => s.mapStyle);
  // Na jasnej mapie parabola i pocisk są czarne (czarna linia w powietrzu).
  const lightMap = mapStyle === 'light';

  const sheetRef = useRef<SVGPolygonElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const leadRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const glowRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    if (!ready || !flight) return;
    const { salvo, startedAt, durationMs } = flight;
    const shooter = salvo.shooter;
    const impact = salvo.impact;
    const totalDistance = distanceM(shooter, impact);
    const bearing = azimuthDeg(shooter, impact);
    const arcExponent = getFireSupportProfile(
      salvo.fireSupport ?? 'mortar'
    ).arcExponent;

    let raf = 0;
    let cancelled = false;

    const hide = () => {
      sheetRef.current?.setAttribute('points', '');
      trailRef.current?.setAttribute('d', '');
      leadRef.current?.setAttribute('d', '');
      dotRef.current?.setAttribute('opacity', '0');
      glowRef.current?.setAttribute('opacity', '0');
    };

    const tick = () => {
      if (cancelled) return;
      const now = platform.clock.now();
      const p = clamp((now - startedAt) / Math.max(1, durationMs), 0, 1);
      if (p <= 0) {
        hide();
        raf = requestAnimationFrame(tick);
        return;
      }

      // Skala wysokości łuku względem długości toru na ekranie (reaguje na zoom).
      const a = projectLngLat(shooter.lon, shooter.lat);
      const b = projectLngLat(impact.lon, impact.lat);
      if (!a || !b) {
        hide();
        raf = requestAnimationFrame(tick);
        return;
      }
      const baseLen = Math.hypot(b.x - a.x, b.y - a.y);
      const arcHeight = clamp(
        baseLen * ARC_HEIGHT_FACTOR,
        ARC_MIN_HEIGHT_PX,
        ARC_MAX_HEIGHT_PX
      );

      const ground: Array<[number, number]> = [];
      const curve: Array<[number, number]> = [];
      for (let i = 0; i <= SAMPLES; i++) {
        const t = (p * i) / SAMPLES;
        const pos = destinationPoint(shooter, bearing, totalDistance * t);
        const pt = projectLngLat(pos.lon, pos.lat);
        if (!pt) continue;
        ground.push([pt.x, pt.y]);
        const h = arcHeightAt(t, arcHeight, arcExponent);
        curve.push([pt.x, pt.y - h]);
      }
      if (curve.length < 2 || ground.length < 2) {
        hide();
        raf = requestAnimationFrame(tick);
        return;
      }

      // Zasłona: obszar między osią strzału (ziemią) a parabolą, tylko do p.
      const sheetPoints = [
        ...ground.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`),
        ...[...curve]
          .reverse()
          .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`),
      ].join(' ');
      sheetRef.current?.setAttribute('points', sheetPoints);

      // Przebyty ślad paraboli (przerywana linia).
      trailRef.current?.setAttribute(
        'd',
        curve
          .map(
            ([x, y], i) =>
              `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
          )
          .join(' ')
      );

      // Wiodący odcinek paraboli (krótka, jasna kreska przy pocisku).
      const leadStartT = Math.max(0, p - ARC_LEAD_FRACTION);
      const leadPoints: Array<[number, number]> = [];
      for (let i = 0; i <= 8; i++) {
        const t = leadStartT + ((p - leadStartT) * i) / 8;
        const pos = destinationPoint(shooter, bearing, totalDistance * t);
        const pt = projectLngLat(pos.lon, pos.lat);
        if (!pt) continue;
        const h = arcHeightAt(t, arcHeight, arcExponent);
        leadPoints.push([pt.x, pt.y - h]);
      }
      leadRef.current?.setAttribute(
        'd',
        leadPoints
          .map(
            ([x, y], i) =>
              `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
          )
          .join(' ')
      );

      const [headX, headY] = curve[curve.length - 1];
      dotRef.current?.setAttribute('cx', headX.toFixed(1));
      dotRef.current?.setAttribute('cy', headY.toFixed(1));
      dotRef.current?.setAttribute('opacity', '1');
      glowRef.current?.setAttribute('cx', headX.toFixed(1));
      glowRef.current?.setAttribute('cy', headY.toFixed(1));
      glowRef.current?.setAttribute('opacity', '1');

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [ready, flight]);

  if (!flight || !ready) return null;

  return (
    <svg
      data-flight-arc
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="salva-arc-sheet" x1="0" y1="1" x2="0" y2="0">
          {lightMap ? (
            <>
              <stop offset="0%" stopColor="#000000" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#000000" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.03" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
              <stop offset="55%" stopColor="#cfe8ff" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#cfe8ff" stopOpacity="0.03" />
            </>
          )}
        </linearGradient>
      </defs>

      {/* Półprzezroczysta pionowa zasłona nad osią strzału */}
      <polygon
        ref={sheetRef}
        data-flight-arc-sheet
        points=""
        fill="url(#salva-arc-sheet)"
        stroke={lightMap ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.28)'}
        strokeWidth={1}
        strokeLinejoin="round"
      />

      {/* Przebyty ślad paraboli */}
      <path
        ref={trailRef}
        data-flight-arc-trail
        d=""
        fill="none"
        stroke={lightMap ? '#000000' : '#ededed'}
        strokeOpacity={0.85}
        strokeWidth={1.6}
        strokeDasharray="5 4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Wiodący odcinek toru przy pocisku */}
      <path
        ref={leadRef}
        data-flight-arc-lead
        d=""
        fill="none"
        stroke={lightMap ? '#000000' : '#ffffff'}
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Poświata i punkt pocisku */}
      <circle
        ref={glowRef}
        cx="0"
        cy="0"
        r={11}
        fill={lightMap ? '#000000' : '#ffffff'}
        fillOpacity={0.16}
        opacity={0}
      />
      <circle
        ref={dotRef}
        data-flight-arc-dot
        cx="0"
        cy="0"
        r={4}
        fill={lightMap ? '#000000' : '#ffffff'}
        stroke={lightMap ? '#ffffff' : '#0a0a0a'}
        strokeWidth={1.2}
        opacity={0}
      />
    </svg>
  );
}
