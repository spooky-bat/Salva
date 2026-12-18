import { useEffect, useRef } from 'react';
import {
  FLIGHT_LEAD_COLOR_HEX,
  useAppearanceStore,
} from '@/lib/contracts/appearance';
import { platform } from '@/lib/platform';
import {
  azimuthDeg,
  destinationPoint,
  distanceM,
} from '@/lib/geo/geometry';
import { useMapRuntime } from '@/lib/map/runtime';
import { useBallisticStore } from './store';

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
 * Wizualna (nie fizyczna) parabola lotu pocisku na półprzezroczystej
 * „zasłonie” stojącej pionowo nad osią strzału. Rysowana w SVG nad mapą,
 * rzutowana przez `map.project` w każdym kroku animacji (podąża za ruchem,
 * zoomem, obrotem i przechyłem kamery). Pokazuje wyłącznie przebyty fragment
 * toru — nic przed pociskiem, więc punkt trafienia pozostaje ukryty.
 */
export function FlightArcOverlay() {
  const map = useMapRuntime((s) => s.map);
  const ready = useMapRuntime((s) => s.ready);
  const flight = useBallisticStore((s) => s.flight);
  const flightLeadColor = useAppearanceStore((s) => s.flightLeadColor);
  const trailColor = FLIGHT_LEAD_COLOR_HEX[flightLeadColor] ?? '#666666';

  const sheetRef = useRef<SVGPolygonElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const leadRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const glowRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    if (!map || !ready || !flight) return;
    const { salvo, startedAt, durationMs } = flight;
    const shooter = salvo.shooter;
    const impact = salvo.impact;
    const totalDistance = distanceM(shooter, impact);
    const bearing = azimuthDeg(shooter, impact);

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
      const a = map.project({ lng: shooter.lon, lat: shooter.lat });
      const b = map.project({ lng: impact.lon, lat: impact.lat });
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
        const pt = map.project({ lng: pos.lon, lat: pos.lat });
        ground.push([pt.x, pt.y]);
        const h = arcHeight * 4 * t * (1 - t);
        curve.push([pt.x, pt.y - h]);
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
        const pt = map.project({ lng: pos.lon, lat: pos.lat });
        const h = arcHeight * 4 * t * (1 - t);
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
  }, [map, ready, flight]);

  if (!flight || !map || !ready) return null;

  return (
    <svg
      data-flight-arc
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="salva-arc-sheet" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
          <stop offset="55%" stopColor="#cfe8ff" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#cfe8ff" stopOpacity="0.03" />
        </linearGradient>
      </defs>

      {/* Półprzezroczysta pionowa zasłona nad osią strzału */}
      <polygon
        ref={sheetRef}
        data-flight-arc-sheet
        points=""
        fill="url(#salva-arc-sheet)"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth={1}
        strokeLinejoin="round"
      />

      {/* Przebyty ślad paraboli */}
      <path
        ref={trailRef}
        data-flight-arc-trail
        d=""
        fill="none"
        stroke={trailColor}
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
        stroke={trailColor}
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
        fill="#ffffff"
        fillOpacity={0.16}
        opacity={0}
      />
      <circle
        ref={dotRef}
        data-flight-arc-dot
        cx="0"
        cy="0"
        r={4}
        fill="#ffffff"
        stroke="#0a0a0a"
        strokeWidth={1.2}
        opacity={0}
      />
    </svg>
  );
}
