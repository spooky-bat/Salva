import { useI18n } from '@/lib/i18n';
import { formatMgrs, formatUtm, formatWgs84 } from '@/lib/geo/coords';
import { useMapRuntime } from '@/lib/map/runtime';

function Row({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-baseline gap-2 whitespace-nowrap">
      <span className="w-9 shrink-0 text-[var(--text-muted)]">{label}</span>
      <span className={`tabular-nums ${valueClass ?? 'text-[var(--text-primary)]'}`}>
        {value}
      </span>
    </div>
  );
}

export function GridHud() {
  const { t } = useI18n();
  const center = useMapRuntime((s) => s.center);
  const elevM = useMapRuntime((s) => s.centerElevM);

  if (!center) return null;

  return (
    <div
      className="pointer-events-none fixed z-20 ml-0 max-w-[calc(100vw-76px)] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] shadow-[var(--shadow-popover)] backdrop-blur-sm"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
        left: '62px',
      }}
    >
      <Row
        label={t('grids.mgrs')}
        value={formatMgrs(center.lat, center.lon, 1)}
        valueClass="text-[#3fb950]"
      />
      <Row
        label={t('grids.utm')}
        value={formatUtm(center.lat, center.lon)}
        valueClass="text-[var(--text-secondary)]"
      />
      <Row
        label={t('grids.wgs84')}
        value={formatWgs84(center.lat, center.lon, 5)}
        valueClass="text-[#67b8cc]"
      />
      {elevM !== null && (
        <Row
          label={t('grids.elevation')}
          value={`${Math.round(elevM)} ${t('grids.elevationUnit')}`}
          valueClass="text-[var(--text-muted)]"
        />
      )}
    </div>
  );
}
