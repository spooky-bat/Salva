import { useState } from 'react';
import {
  CircleDot,
  Crosshair,
  History,
  Navigation,
  Rocket,
  type LucideIcon,
} from 'lucide-react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import {
  selectUplinkCounters,
  useUplinkStore,
} from '@/lib/contracts/uplink';
import {
  formatDateTime,
  formatDistanceM,
} from '@/lib/geo/geometry';
import { Notice, ReadoutRow } from '@/components/ui';
import {
  FIRE_SUPPORT_ORDER,
  formatDispersionPercent,
  getFireSupportProfile,
  type FireSupportId,
} from './fireSupport';
import { useBallisticStore } from './store';
import { LastSalvoReadout } from './LastSalvoReadout';

const SUPPORT_ICONS: Record<FireSupportId, LucideIcon> = {
  mortar: CircleDot,
  artillery: Crosshair,
  rocket: Rocket,
  cruise: Navigation,
};

type CategoryId = `support-${FireSupportId}` | 'history';

const HISTORY_CATEGORY: {
  id: 'history';
  labelKey: MessageKey;
  Icon: LucideIcon;
} = {
  id: 'history',
  labelKey: 'ballistic.salvoHistory',
  Icon: History,
};

/**
 * Zawartość kategorii historii: ostatni wynik (gdy nie jest pokazywany jako
 * nakładka na mapie) oraz lista salw. Sterowanie strzałem i celem jest wyłącznie
 * na mapie — menu nie dubluje kontrolek.
 */
function HistoryCategory() {
  const { t } = useI18n();
  const salvos = useBallisticStore((s) => s.salvos);
  const lastSalvoFloating = useAppearanceStore((s) => s.lastSalvoFloating);
  const uplinkLog = useUplinkStore((s) => s.log);
  const uplinkCounters = selectUplinkCounters(uplinkLog);

  const latest = salvos[0] ?? null;

  return (
    <div className="space-y-4">
      {latest && !lastSalvoFloating && (
        <section>
          <h3 className="mb-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
            {t('ballistic.resultTitle')}
          </h3>
          <LastSalvoReadout salvo={latest} counters={uplinkCounters} />
        </section>
      )}

      <section>
        <h3 className="mb-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
          {t('ballistic.salvoHistory')}
        </h3>
        {salvos.length === 0 ? (
          <Notice>{t('ballistic.emptyHistory')}</Notice>
        ) : (
          <ul className="space-y-1.5">
            {salvos.map((salvo) => (
              <li
                key={salvo.id}
                className="flex items-baseline justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-2 font-mono text-[11px]"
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
      </section>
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
    <div className="space-y-2">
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
  );
}

/**
 * Dwukolumnowe menu Ostrzału (jak Ustawienia): pierwsza kolumna to lista
 * kategorii (środki ogniowe + historia salw), druga kolumna pojawia się dopiero
 * po wybraniu kategorii. Wybór kategorii środka ogniowego ustawia aktywny profil.
 * Celowanie, stanowisko i przycisk strzału są na mapie — menu nie dubluje kontrolek.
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

        <button
          type="button"
          onClick={() => setCategory(HISTORY_CATEGORY.id)}
          aria-current={category === HISTORY_CATEGORY.id ? 'page' : undefined}
          data-category-id={HISTORY_CATEGORY.id}
          className={cn(
            'flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-[6px] px-2 py-2 text-left text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
            category === HISTORY_CATEGORY.id
              ? 'bg-[var(--accent-primary)] font-semibold text-[var(--accent-primary-fg)]'
              : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
          )}
        >
          <HISTORY_CATEGORY.Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{t(HISTORY_CATEGORY.labelKey)}</span>
        </button>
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
          ) : (
            <HistoryCategory />
          )}
        </div>
      )}
    </>
  );
}
