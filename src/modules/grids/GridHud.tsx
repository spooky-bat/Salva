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

export function GridHud() {
  const { t } = useI18n();
  const center = useMapRuntime((s) => s.center);
  const elevM = useMapRuntime((s) => s.centerElevM);
  const enabled = useGridPrefsStore((s) => s.enabled);
  const highlightColor = useGridPrefsStore((s) => s.highlightColor);
  const brightness = useGridPrefsStore((s) => s.brightness);
  const autoContrast = useGridPrefsStore((s) => s.autoContrast);

  if (!center) return null;

  const hasAnyRow =
    enabled.mgrs || enabled.utm || enabled.wgs84 || elevM !== null;
  if (!hasAnyRow) return null;

  const { color } = resolveGridAppearance({
    highlightColor,
    brightness,
    autoContrast,
  });

  return (
    <div
      className="pointer-events-none fixed z-20 ml-0 max-w-[calc(100vw-76px)] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] shadow-[var(--shadow-popover)] backdrop-blur-sm"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
        left: '62px',
      }}
    >
      {enabled.mgrs && (
        <Row
          label={t('grids.mgrs')}
          value={formatMgrs(center.lat, center.lon, 1)}
          color={color}
        />
      )}
      {enabled.utm && (
        <Row
          label={t('grids.utm')}
          value={formatUtm(center.lat, center.lon)}
          color={color}
        />
      )}
      {enabled.wgs84 && (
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
  );
}
