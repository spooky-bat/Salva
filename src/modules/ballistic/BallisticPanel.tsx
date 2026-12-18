import { useEffect, useRef } from 'react';
import { Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useLocationStore } from '@/lib/contracts/location';
import {
  formatMgrs,
  formatUtm,
  formatWgs84,
} from '@/lib/geo/coords';
import {
  formatAzimuth,
  formatDateTime,
  formatDistanceM,
  formatElevM,
} from '@/lib/geo/geometry';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  ActionButton,
  Notice,
  ReadoutRow,
  SectionCard,
} from '@/components/ui';
import { useBallisticStore } from './store';

export function BallisticPanel() {
  const { t } = useI18n();
  const mapReady = useMapRuntime((s) => s.ready);
  const position = useLocationStore((s) => s.position);
  const target = useBallisticStore((s) => s.target);
  const radiusM = useBallisticStore((s) => s.radiusM);
  const pickMode = useBallisticStore((s) => s.pickMode);
  const salvos = useBallisticStore((s) => s.salvos);
  const setRadiusM = useBallisticStore((s) => s.setRadiusM);
  const setPickMode = useBallisticStore((s) => s.setPickMode);
  const fire = useBallisticStore((s) => s.fire);

  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(
    () => () => {
      useBallisticStore.getState().setPickMode(false);
    },
    []
  );

  const latest = salvos[0] ?? null;

  const handleFire = () => {
    const result = fire();
    if (result) {
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
        {t('ballistic.description')}
      </p>

      <SectionCard title={t('ballistic.targetSection')}>
        <ActionButton
          variant={pickMode ? 'primary' : 'secondary'}
          disabled={!mapReady}
          onClick={() => setPickMode(!pickMode)}
          aria-pressed={pickMode}
        >
          <Crosshair className="h-4 w-4" />
          {pickMode
            ? t('ballistic.targetPickButtonActive')
            : t('ballistic.targetPick')}
        </ActionButton>

        {pickMode && <Notice tone="ok">{t('ballistic.targetPickActive')}</Notice>}

        {!target ? (
          <Notice>{t('ballistic.targetNone')}</Notice>
        ) : (
          <div className="space-y-1.5">
            <ReadoutRow
              label={t('ballistic.targetCenter')}
              value={formatMgrs(target.lat, target.lon, 1)}
              valueClassName="text-[var(--status-clear)]"
            />
            <ReadoutRow
              label={t('grids.wgs84')}
              value={formatWgs84(target.lat, target.lon, 5)}
              valueClassName="text-[var(--accent-cyan)]"
            />
          </div>
        )}

        <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="ballistic-radius"
              className="text-[11px] font-medium text-[var(--text-secondary)]"
            >
              {t('ballistic.radius')}
            </label>
            <span className="font-mono text-[12px] tabular-nums text-[var(--text-primary)]">
              {radiusM} {t('ballistic.radiusUnit')}
            </span>
          </div>
          <input
            id="ballistic-radius"
            type="range"
            min={25}
            max={500}
            step={25}
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            className="h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
          />
        </div>
      </SectionCard>

      <SectionCard title={t('ballistic.shooterSection')}>
        {position ? (
          <div className="space-y-1.5">
            <ReadoutRow
              label={t('grids.mgrs')}
              value={formatMgrs(position.lat, position.lon, 1)}
              valueClassName="text-[var(--accent-cyan)]"
            />
            <ReadoutRow
              label={t('grids.utm')}
              value={formatUtm(position.lat, position.lon)}
            />
          </div>
        ) : (
          <Notice tone="warn">{t('ballistic.shooterNone')}</Notice>
        )}
      </SectionCard>

      <div className="space-y-1.5">
        <ActionButton
          variant="primary"
          onClick={handleFire}
          disabled={!target || !position}
          className="min-h-[52px] text-[15px] font-semibold tracking-wide"
        >
          <Crosshair className="h-5 w-5" />
          {t('ballistic.fire')}
        </ActionButton>
        {(!target || !position) && (
          <Notice>{t('ballistic.fireHint')}</Notice>
        )}
      </div>

      {latest && (
        <div ref={resultRef}>
          <SectionCard title={t('ballistic.resultTitle')}>
            <div className="space-y-1.5">
              <ReadoutRow
                label={t('ballistic.distance')}
                value={formatDistanceM(latest.distanceM)}
              />
              <ReadoutRow
                label={t('ballistic.azimuth')}
                value={formatAzimuth(latest.azimuthDeg)}
                valueClassName="text-[var(--accent-cyan)]"
              />
              <ReadoutRow
                label={t('ballistic.deltaElev')}
                value={formatElevM(latest.deltaElevM)}
              />
              <ReadoutRow
                label={t('ballistic.impact')}
                value={latest.mgrs}
                valueClassName="text-[var(--status-blocked)]"
              />
              <ReadoutRow
                label={t('grids.wgs84')}
                value={latest.wgs84}
              />
              {latest.impactElevM !== null && (
                <ReadoutRow
                  label={t('ballistic.impactElev')}
                  value={formatElevM(latest.impactElevM)}
                />
              )}
              <ReadoutRow
                label={t('ballistic.uplinkLabel')}
                value={t('ballistic.uplinkMock')}
                valueClassName="text-[var(--text-muted)]"
              />
              <ReadoutRow
                label={t('location.updatedAt')}
                value={formatDateTime(latest.at)}
                valueClassName="text-[var(--text-muted)]"
              />
            </div>
          </SectionCard>
        </div>
      )}

      <SectionCard title={t('ballistic.salvoHistory')}>
        {salvos.length === 0 ? (
          <Notice>{t('ballistic.emptyHistory')}</Notice>
        ) : (
          <ul className="space-y-1.5">
            {salvos.map((salvo) => (
              <li
                key={salvo.id}
                className="flex items-baseline justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] px-2.5 py-2 font-mono text-[10px]"
              >
                <span className="truncate text-[var(--text-secondary)]">
                  {salvo.mgrs}
                </span>
                <span className="shrink-0 tabular-nums text-[var(--text-muted)]">
                  {formatDistanceM(salvo.distanceM)} · {formatDateTime(salvo.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
