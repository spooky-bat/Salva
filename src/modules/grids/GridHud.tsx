import { useI18n } from '@/lib/i18n';
import { formatMgrs, formatUtm, formatWgs84 } from '@/lib/geo/coords';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  resolveGridAppearance,
  useGridPrefsStore,
} from '@/lib/contracts/grids';

function Row({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="flex items-baseline gap-2 whitespace-nowrap">
      <span className="w-9 shrink-0 text-[var(--text-muted)]">{label}</span>
      <span
        className="tabular-nums"
        style={{ color: color ?? 'var(--text-primary)' }}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * Prosty kompas — kursor wskazujący północ. Obraca się wraz z mapą
 * (obrót mapy w stopniach, 0 = północ u góry), z płynnym przejściem CSS.
 */
function MapCompass() {
  const { t } = useI18n();
  const bearing = useMapRuntime((s) => s.bearing);

  return (
    <div
      role="img"
      aria-label={t('grids.compass')}
      title={t('grids.compass')}
      data-map-compass
      data-bearing={Math.round(bearing)}
      className="pointer-events-none flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)]/85 shadow-[var(--shadow-popover)] backdrop-blur-sm"
    >
      <svg
        viewBox="0 0 32 32"
        className="h-[30px] w-[30px]"
        style={{
          transform: `rotate(${-bearing}deg)`,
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
    </div>
  );
}

export function GridHud() {
  const { t } = useI18n();
  const center = useMapRuntime((s) => s.center);
  const elevM = useMapRuntime((s) => s.centerElevM);
  const system = useGridPrefsStore((s) => s.system);
  const highlightColor = useGridPrefsStore((s) => s.highlightColor);
  const brightness = useGridPrefsStore((s) => s.brightness);
  const autoContrast = useGridPrefsStore((s) => s.autoContrast);

  if (!center) return null;

  const { color } = resolveGridAppearance({
    highlightColor,
    brightness,
    autoContrast,
  });

  return (
    <div
      className="pointer-events-none absolute z-20 flex max-w-[calc(100%-16px)] items-start gap-1.5"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 8px)',
        left: '8px',
      }}
    >
      <div
        data-grid-hud
        className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] shadow-[var(--shadow-popover)] backdrop-blur-sm"
      >
        {system === 'mgrs' && (
          <Row
            label={t('grids.mgrs')}
            value={formatMgrs(center.lat, center.lon, 1)}
            color={color}
          />
        )}
        {system === 'utm' && (
          <Row
            label={t('grids.utm')}
            value={formatUtm(center.lat, center.lon)}
            color={color}
          />
        )}
        {system === 'wgs84' && (
          <Row
            label={t('grids.wgs84')}
            value={formatWgs84(center.lat, center.lon, 5)}
            color={color}
          />
        )}
        {elevM !== null && (
          <Row
            label={t('grids.elevation')}
            value={`${Math.round(elevM)} ${t('grids.elevationUnit')}`}
            color="var(--text-muted)"
          />
        )}
      </div>

      <MapCompass />
    </div>
  );
}
