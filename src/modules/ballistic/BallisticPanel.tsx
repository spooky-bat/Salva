import { useRef } from 'react';
import { Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { useLocationStore } from '@/lib/contracts/location';
import {
  selectUplinkCounters,
  useUplinkStore,
} from '@/lib/contracts/uplink';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { LastSalvoReadout } from './LastSalvoReadout';
import {
  formatMgrs,
  formatUtm,
  formatWgs84,
} from '@/lib/geo/coords';
import {
  distanceM,
  formatDateTime,
  formatDistanceM,
} from '@/lib/geo/geometry';
import { useMapRuntime } from '@/lib/map/runtime';
import { confirmCursor, useCursorStore } from '@/lib/contracts/cursor';
import {
  ActionButton,
  Notice,
  ReadoutRow,
  SectionCard,
} from '@/components/ui';
import {
  RAPID_FIRE_MAX_CONCURRENT,
  useBallisticStore,
} from './store';
import { useFireCooldownActive } from './useFlightRemaining';
import {
  FIRE_SUPPORT_ORDER,
  classifyRange,
  computeDispersionRadiusM,
  formatDispersionPercent,
  getFireSupportProfile,
} from './fireSupport';

export function BallisticPanel() {
  const { t } = useI18n();
  const mapReady = useMapRuntime((s) => s.ready);
  const canMark = useCursorStore(
    (s) => s.activeId === 'ballistic' && s.valid
  );
  const position = useLocationStore((s) => s.position);
  const target = useBallisticStore((s) => s.target);
  const salvos = useBallisticStore((s) => s.salvos);
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const setFireSupport = useBallisticStore((s) => s.setFireSupport);
  const fire = useBallisticStore((s) => s.fire);
  const uplinkLog = useUplinkStore((s) => s.log);
  const lastSalvoFloating = useAppearanceStore((s) => s.lastSalvoFloating);
  const rapidFireEnabled = useAppearanceStore((s) => s.rapidFireEnabled);
  const flights = useBallisticStore((s) => s.flights);
  const fireCooldownUntil = useBallisticStore((s) => s.fireCooldownUntil);
  const cooldownActive = useFireCooldownActive(fireCooldownUntil);

  const resultRef = useRef<HTMLDivElement>(null);
  const uplinkCounters = selectUplinkCounters(uplinkLog);

  const profile = getFireSupportProfile(fireSupport);
  const targetDistanceM =
    target && position ? distanceM(position, target) : null;
  const rangeStatus =
    targetDistanceM !== null
      ? classifyRange(profile, targetDistanceM)
      : null;
  const flightsBlocked = rapidFireEnabled
    ? flights.length >= RAPID_FIRE_MAX_CONCURRENT
    : flights.length > 0;
  const canFire = Boolean(
    target &&
      position &&
      rangeStatus === 'in-range' &&
      !cooldownActive &&
      !flightsBlocked
  );
  const dispersionRadiusM =
    targetDistanceM !== null
      ? computeDispersionRadiusM(profile, targetDistanceM)
      : null;

  const latest = salvos[0] ?? null;

  const handleFire = () => {
    const result = fire();
    if (result && useBallisticStore.getState().flights.length === 0) {
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  return (
    <div className="space-y-3">
      {/* Przełącznik środka ogniowego — na samej górze, pod nagłówkiem */}
      <div className="space-y-1.5">
        <div
          role="group"
          aria-label={t('ballistic.fireSupportLabel')}
          data-fire-support-switch
          className="grid grid-cols-2 gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-0.5"
        >
          {FIRE_SUPPORT_ORDER.map((id) => {
            const option = getFireSupportProfile(id);
            const active = fireSupport === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFireSupport(id)}
                aria-pressed={active}
                data-fire-support={id}
                title={t(option.labelKey)}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border px-1 py-1 text-center text-[11px] font-medium leading-tight transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                )}
              >
                {t(option.labelKey)}
              </button>
            );
          })}
        </div>
        <p
          data-fire-support-ranges
          className="text-center font-mono text-[10px] tabular-nums text-[var(--text-muted)]"
        >
          {t('ballistic.rangeInfo', {
            min: formatDistanceM(profile.range.minM),
            max: formatDistanceM(profile.range.maxM),
            optimal: formatDistanceM(profile.range.optimalM),
          })}
        </p>
      </div>

      <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
        {t('ballistic.description')}
      </p>

      <SectionCard title={t('ballistic.targetSection')}>
        <ActionButton
          variant="secondary"
          disabled={!mapReady || !canMark}
          onClick={() => confirmCursor()}
        >
          <Crosshair className="h-4 w-4" />
          {t('ballistic.targetPick')}
        </ActionButton>

        {canMark && <Notice tone="ok">{t('ballistic.targetPickActive')}</Notice>}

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
            {targetDistanceM !== null && (
              <ReadoutRow
                label={t('ballistic.targetDistance')}
                value={formatDistanceM(targetDistanceM)}
                valueClassName={
                  rangeStatus === 'in-range'
                    ? undefined
                    : 'text-[var(--status-warning)]'
                }
              />
            )}
            {dispersionRadiusM !== null && (
              <ReadoutRow
                label={t('ballistic.dispersionRadius')}
                value={formatDistanceM(dispersionRadiusM)}
                valueClassName="text-[var(--status-clear)]"
              />
            )}
          </div>
        )}

        <p
          data-dispersion-hint
          className="border-t border-[var(--border-subtle)] pt-2.5 text-[11px] leading-relaxed text-[var(--text-muted)]"
        >
          {t('ballistic.dispersionHint', {
            percent: formatDispersionPercent(profile),
          })}
        </p>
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
          disabled={!canFire}
          className="min-h-[52px] text-[15px] font-semibold tracking-wide"
        >
          <Crosshair className="h-5 w-5" />
          {t('ballistic.fire')}
        </ActionButton>
        {(!target || !position) && (
          <Notice>{t('ballistic.fireHint')}</Notice>
        )}
        {target && position && rangeStatus === 'too-close' && (
          <Notice tone="warn">
            {t('ballistic.rangeTooClose', {
              min: formatDistanceM(profile.range.minM),
            })}
          </Notice>
        )}
        {target && position && rangeStatus === 'too-far' && (
          <Notice tone="warn">
            {t('ballistic.rangeTooFar', {
              max: formatDistanceM(profile.range.maxM),
            })}
          </Notice>
        )}
      </div>

      {latest && !lastSalvoFloating && (
        <div ref={resultRef}>
          <SectionCard title={t('ballistic.resultTitle')}>
            <LastSalvoReadout salvo={latest} counters={uplinkCounters} />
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
