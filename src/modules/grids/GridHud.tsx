import { useEffect, useState, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n';
import { formatMgrs, formatUtm, formatWgs84 } from '@/lib/geo/coords';
import { easeTo } from '@/lib/map/api';
import { useMapRuntime } from '@/lib/map/runtime';
import { useGridPrefsStore } from '@/lib/contracts/grids';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2 whitespace-nowrap">
      <span className="w-9 shrink-0 text-[var(--text-muted)]">{label}</span>
      <span className="tabular-nums text-[var(--text-primary)]">{children}</span>
    </div>
  );
}

/**
 * Wartość współrzędnych: przedrostek (strefa / pas / kwadrat) mniejszy,
 * ostatnie klastry cyfr (easting/northing) nieco większe.
 */
function CoordinateValue({
  prefix,
  main,
}: {
  prefix?: string;
  main: string;
}) {
  return (
    <>
      {prefix && <span className="text-[10px]">{prefix} </span>}
      <span className="text-[12px]">{main}</span>
    </>
  );
}

/** Dzieli MGRS („34U EC 01354 98018”) na przedrostek i klastry cyfr. */
function splitMgrs(value: string): { prefix: string; main: string } {
  const first = value.indexOf(' ');
  const second = first >= 0 ? value.indexOf(' ', first + 1) : -1;
  if (second < 0) return { prefix: '', main: value };
  return {
    prefix: value.slice(0, second),
    main: value.slice(second + 1),
  };
}

/** Dzieli UTM („34N 500683E 5786620N”) na strefę i wskaźniki E/N. */
function splitUtm(value: string): { prefix: string; main: string } {
  const first = value.indexOf(' ');
  if (first < 0) return { prefix: '', main: value };
  return {
    prefix: value.slice(0, first),
    main: value.slice(first + 1),
  };
}

/**
 * Prosty kompas — kursor wskazujący północ. Obraca się wraz z mapą
 * (obrót mapy w stopniach, 0 = północ u góry), z płynnym przejściem CSS.
 */
/** Najkrótsza różnica kątów w stopniach w zakresie [-180, 180). */
function shortestAngleDelta(delta: number): number {
  return ((delta % 360) + 540) % 360 - 180;
}

function MapCompass() {
  const { t } = useI18n();
  const bearing = useMapRuntime((s) => s.bearing);
  // Ciągły (nierozwinięty) kąt obrotu kompasu — bez przeskoku o 360° przy przejściu
  // przez południe (bearing -180/180), dzięki czemu animacja CSS nie „zawraca”.
  const [rotation, setRotation] = useState(() => -bearing);

  useEffect(() => {
    const target = -bearing;
    setRotation((prev) => prev + shortestAngleDelta(target - prev));
  }, [bearing]);

  const handleResetNorth = () => {
    easeTo({ bearing: 0, duration: 450 });
  };

  // Czubek grotu północy w viewBox 32×32: (16, 4.5) → środek (16, 16), promień 11.5.
  // SVG ma 44 px (skala 44/32) — liczymy położenie końcówki po obrocie o `rotation`,
  // żeby litera „N” była przyczepiona do czubka i zawsze stała czytelnie (bez obrotu).
  const tipRadiusPx = (11.5 * 44) / 32 + 3;
  const angle = (rotation * Math.PI) / 180;
  const tipX = Math.sin(angle) * tipRadiusPx;
  const tipY = -Math.cos(angle) * tipRadiusPx;

  return (
    <button
      type="button"
      onClick={handleResetNorth}
      aria-label={t('grids.compassReset')}
      title={t('grids.compassReset')}
      data-map-compass
      data-bearing={Math.round(bearing)}
      className="pointer-events-auto relative flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border-0 bg-transparent p-0 transition-colors hover:bg-[var(--surface-hover)]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
    >
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        className="h-11 w-11 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: 'transform 120ms linear',
          willChange: 'transform',
        }}
      >
        <circle
          cx="16"
          cy="16"
          r="12.5"
          fill="none"
          stroke="var(--border-hover)"
          strokeWidth="1"
        />
        {/* Kursor północy */}
        <polygon points="16,4.5 21,22 16,18.5 11,22" fill="var(--text-primary)" />
        <circle cx="16" cy="16" r="1.4" fill="var(--surface-primary)" />
      </svg>
      {/* Litera N przy czubku grotu — zawsze czytelna (nie obraca się z kompasem) */}
      <span
        aria-hidden="true"
        data-compass-north
        className="pointer-events-none absolute select-none font-mono text-[9px] font-semibold leading-none text-[var(--text-primary)]"
        style={{
          left: `calc(50% + ${tipX}px)`,
          top: `calc(50% + ${tipY}px)`,
          transform: 'translate(-50%, -50%)',
        }}
      >
        N
      </span>
    </button>
  );
}

export function GridHud() {
  const { t } = useI18n();
  const center = useMapRuntime((s) => s.center);
  const elevM = useMapRuntime((s) => s.centerElevM);
  const system = useGridPrefsStore((s) => s.system);

  if (!center) return null;

  const mgrs = system === 'mgrs' ? splitMgrs(formatMgrs(center.lat, center.lon, 1)) : null;
  const utm = system === 'utm' ? splitUtm(formatUtm(center.lat, center.lon)) : null;

  return (
    <div
      className="pointer-events-none absolute z-30 flex max-w-[calc(100%_-_16px)] items-start gap-1.5"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 8px)',
        left: '8px',
      }}
    >
      <div
        data-grid-hud
        className="pointer-events-auto border-0 bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] backdrop-blur-sm"
      >
        {mgrs && (
          <Row label={t('grids.mgrs')}>
            <CoordinateValue prefix={mgrs.prefix} main={mgrs.main} />
          </Row>
        )}
        {utm && (
          <Row label={t('grids.utm')}>
            <CoordinateValue prefix={utm.prefix} main={utm.main} />
          </Row>
        )}
        {system === 'wgs84' && (
          <Row label={t('grids.wgs84')}>
            {formatWgs84(center.lat, center.lon, 5)}
          </Row>
        )}
        {elevM !== null && (
          <Row label={t('grids.elevation')}>
            {`${Math.round(elevM)} ${t('grids.elevationUnit')}`}
          </Row>
        )}
      </div>

      <MapCompass />
    </div>
  );
}
