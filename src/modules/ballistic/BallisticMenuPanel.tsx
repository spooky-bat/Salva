import { useRef, useState } from 'react';
import {
  Bomb,
  CircleDot,
  Crosshair,
  MapPin,
  Navigation,
  Rocket,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { useLocationStore } from '@/lib/contracts/location';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import {
  selectUplinkCounters,
  useUplinkStore,
} from '@/lib/contracts/uplink';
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
import { confirmActivePick, useMapRuntime } from '@/lib/map/runtime';
import {
  ActionButton,
  Notice,
  ReadoutRow,
  SectionCard,
} from '@/components/ui';
import {
  FIRE_SUPPORT_ORDER,
  classifyRange,
  computeDispersionRadiusM,
  formatDispersionPercent,
  getFireSupportProfile,
  type FireSupportId,
} from './fireSupport';
import {
  RAPID_FIRE_MAX_CONCURRENT,
  useBallisticStore,
} from './store';
import { useFireCooldownActive } from './useFlightRemaining';
import { LastSalvoReadout } from './LastSalvoReadout';

const SUPPORT_ICONS: Record<FireSupportId, LucideIcon> = {
  mortar: CircleDot,
  artillery: Crosshair,
  rocket: Rocket,
  cruise: Navigation,
};

type CategoryId =
  | `support-${FireSupportId}`
  | 'target'
  | 'shooter'
  | 'fire';

const SECTION_CATEGORIES: Array<{
  id: Exclude<CategoryId, `support-${FireSupportId}`>;
  labelKey: MessageKey;
  Icon: LucideIcon;
}> = [
  { id: 'target', labelKey: 'ballistic.menu.target', Icon: Target },
  { id: 'shooter', labelKey: 'ballistic.menu.shooter', Icon: MapPin },
  { id: 'fire', labelKey: 'ballistic.menu.fire', Icon: Bomb },
];

/** Zawartość kategorii „Obszar celu”. */
function TargetCategory() {
  const { t } = useI18n();
  const mapReady = useMapRuntime((s) => s.ready);
  const canMark = useMapRuntime(
    (s) => s.activePickId === 'ballistic' && s.activePickMode === 'center'
  );
  const position = useLocationStore((s) => s.position);
  const target = useBallisticStore((s) => s.target);
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const profile = getFireSupportProfile(fireSupport);
  const targetDistanceM =
    target && position ? distanceM(position, target) : null;
  const rangeStatus =
    targetDistanceM !== null
      ? classifyRange(profile, targetDistanceM)
      : null;
  const dispersionRadiusM =
    targetDistanceM !== null
      ? computeDispersionRadiusM(profile, targetDistanceM)
      : null;

  return (
    <SectionCard title={t('ballistic.targetSection')}>
      <ActionButton
        variant="secondary"
        disabled={!mapReady || !canMark}
        onClick={() => confirmActivePick()}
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
  );
}

/** Zawartość kategorii „Stanowisko (GPS)”. */
function ShooterCategory() {
  const { t } = useI18n();
  const position = useLocationStore((s) => s.position);

  return (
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
        <Notice tone="muted">{t('ballistic.shooterNoPositionPanel')}</Notice>
      )}
    </SectionCard>
  );
}

/** Zawartość kategorii „Ostrzał” — przycisk strzału, ostrzeżenia, wynik, historia. */
function FireCategory() {
  const { t } = useI18n();
  const position = useLocationStore((s) => s.position);
  const target = useBallisticStore((s) => s.target);
  const salvos = useBallisticStore((s) => s.salvos);
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const fire = useBallisticStore((s) => s.fire);
  const flights = useBallisticStore((s) => s.flights);
  const fireCooldownUntil = useBallisticStore((s) => s.fireCooldownUntil);
  const cooldownActive = useFireCooldownActive(fireCooldownUntil);
  const rapidFireEnabled = useAppearanceStore((s) => s.rapidFireEnabled);
  const lastSalvoFloating = useAppearanceStore((s) => s.lastSalvoFloating);
  const uplinkLog = useUplinkStore((s) => s.log);
  const uplinkCounters = selectUplinkCounters(uplinkLog);
  const resultRef = useRef<HTMLDivElement>(null);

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
  const latest = salvos[0] ?? null;

  const handleFire = () => {
    const result = fire();
    if (result && useBallisticStore.getState().flights.length === 0) {
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      });
    }
  };

  return (
    <div className="space-y-3">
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
                  {formatDistanceM(salvo.distanceM)} ·{' '}
                  {formatDateTime(salvo.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}

/** Zawartość kategorii środka ogniowego — parametry profilu. */
function SupportCategory({ supportId }: { supportId: FireSupportId }) {
  const { t } = useI18n();
  const profile = getFireSupportProfile(supportId);
  const flightTime = `${(profile.flight.minMs / 1000)
    .toFixed(1)
    .replace('.', ',')}–${(profile.flight.maxMs / 1000)
    .toFixed(1)
    .replace('.', ',')} s`;

  return (
    <SectionCard title={t(profile.labelKey)}>
      <div className="space-y-1.5">
        <ReadoutRow
          label={t('ballistic.profile.rangeMin')}
          value={formatDistanceM(profile.range.minM)}
        />
        <ReadoutRow
          label={t('ballistic.profile.rangeOptimal')}
          value={formatDistanceM(profile.range.optimalM)}
        />
        <ReadoutRow
          label={t('ballistic.profile.rangeMax')}
          value={formatDistanceM(profile.range.maxM)}
        />
        <ReadoutRow
          label={t('ballistic.profile.dispersion')}
          value={formatDispersionPercent(profile)}
          valueClassName="text-[var(--status-clear)]"
        />
        <ReadoutRow
          label={t('ballistic.profile.flightTime')}
          value={flightTime}
        />
        <ReadoutRow
          label={t('ballistic.profile.rof')}
          value={`${profile.limits.maxRatePerMinute}/min`}
        />
        <ReadoutRow
          label={t('ballistic.profile.salvoUnit')}
          value={`${profile.limits.salvoUnit} szt.`}
        />
        <ReadoutRow
          label={t('ballistic.profile.maxAmmo')}
          value={`${profile.limits.maxAmmo} szt.`}
        />
      </div>
    </SectionCard>
  );
}

/**
 * Nowe dwukolumnowe menu Ostrzału (jak Ustawienia): pierwsza kolumna to lista
 * kategorii (środki ogniowe + sekcje), druga kolumna pojawia się dopiero po
 * wybraniu kategorii. Wybór kategorii środka ogniowego ustawia też aktywny profil.
 */
export function BallisticMenuPanel() {
  const { t } = useI18n();
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const setFireSupport = useBallisticStore((s) => s.setFireSupport);
  const [category, setCategory] = useState<CategoryId | null>(null);

  const supportCategoryId = (id: FireSupportId): CategoryId =>
    `support-${id}` as CategoryId;

  const selectSupport = (id: FireSupportId) => {
    setFireSupport(id);
    setCategory(supportCategoryId(id));
  };

  const selectedSupportId =
    category && category.startsWith('support-')
      ? (category.slice('support-'.length) as FireSupportId)
      : null;

  return (
    <>
      <nav
        aria-label={t('ballistic.menu.categoriesLabel')}
        data-ballistic-nav
        data-drawer-first-column
        className="flex w-[122px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)] p-1.5 sm:w-[144px]"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)',
        }}
      >
        {FIRE_SUPPORT_ORDER.map((id) => {
          const profile = getFireSupportProfile(id);
          const Icon = SUPPORT_ICONS[id];
          const active = category === supportCategoryId(id);
          const isCurrent = fireSupport === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectSupport(id)}
              aria-current={active ? 'page' : undefined}
              aria-pressed={isCurrent}
              data-category-id={supportCategoryId(id)}
              data-fire-support-category={id}
              className={cn(
                'flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-[6px] px-2 py-2 text-left text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                active
                  ? 'bg-[var(--accent-primary)] font-semibold text-[var(--accent-primary-fg)]'
                  : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t(profile.labelKey)}</span>
            </button>
          );
        })}

        <div
          aria-hidden="true"
          className="my-0.5 h-px w-full shrink-0 bg-[var(--border-subtle)]"
        />

        {SECTION_CATEGORIES.map(({ id, labelKey, Icon }) => {
          const active = category === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              aria-current={active ? 'page' : undefined}
              data-category-id={id}
              className={cn(
                'flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-[6px] px-2 py-2 text-left text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                active
                  ? 'bg-[var(--accent-primary)] font-semibold text-[var(--accent-primary-fg)]'
                  : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t(labelKey)}</span>
            </button>
          );
        })}
      </nav>

      {category !== null && (
        <div
          data-ballistic-content
          data-drawer-second-column
          data-category-id={category}
          className="min-w-0 flex-1 overflow-y-auto bg-[var(--surface-primary)] p-2.5 sm:p-3"
          style={{
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
          }}
        >
          {selectedSupportId ? (
            <SupportCategory supportId={selectedSupportId} />
          ) : category === 'target' ? (
            <TargetCategory />
          ) : category === 'shooter' ? (
            <ShooterCategory />
          ) : (
            <FireCategory />
          )}
        </div>
      )}
    </>
  );
}
