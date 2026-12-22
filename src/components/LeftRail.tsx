import type { ComponentType } from 'react';
import { useI18n } from '@/lib/i18n';
import type { SalvaModule } from '@/lib/modules/types';

function RailItem({
  mod,
  idx,
  drawerActive,
  showSlotIndices,
  onSelect,
}: {
  mod: SalvaModule;
  idx: number;
  drawerActive: boolean;
  showSlotIndices: boolean;
  onSelect: (id: string) => void;
}) {
  const { t } = useI18n();
  const persistentActive = mod.useRailActive?.() ?? false;
  const active = drawerActive || persistentActive;
  const label = t(mod.titleKey);
  const Icon = mod.icon;
  const slotCode = `S${String(idx + 1).padStart(2, '0')}`;

  return (
    <button
      type="button"
      onClick={() => onSelect(mod.id)}
      title={label}
      aria-label={label}
      aria-pressed={active}
      data-module-id={mod.id}
      data-rail-slot={slotCode}
      className={`relative flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
        active
          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
          : 'border-transparent bg-transparent text-[var(--text-muted)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {showSlotIndices && (
        <span
          aria-hidden="true"
          data-rail-slot-badge={slotCode}
          className="pointer-events-none absolute bottom-0.5 right-0.5 rounded-[3px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-0.5 font-mono text-[8px] leading-tight tabular-nums text-[var(--text-primary)]"
        >
          {slotCode}
        </span>
      )}
    </button>
  );
}

export function LeftRail({
  modules,
  activeIds,
  showSlotIndices = false,
  extras = [],
  onSelect,
  onCloseAll,
  logoActive = false,
  onSelectLogo,
}: {
  modules: SalvaModule[];
  activeIds: string[];
  showSlotIndices?: boolean;
  /** Dodatkowe akcje modułów na dole paska (mogą zwracać null). */
  extras?: ComponentType[];
  onSelect: (id: string) => void;
  onCloseAll: () => void;
  /** Czy aktywna jest szuflada sesji (menu pod logo S). */
  logoActive?: boolean;
  onSelectLogo?: () => void;
}) {
  const { t } = useI18n();

  return (
    <nav
      aria-label={t('rail.ariaLabel')}
      data-shell="left-rail"
      className="relative z-40 flex h-full w-[54px] shrink-0 select-none flex-col items-center border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)]"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="flex w-full shrink-0 flex-col items-center border-b border-[var(--border-subtle)] pb-1.5 pt-1">
        <button
          type="button"
          onClick={() => (onSelectLogo ? onSelectLogo() : onCloseAll())}
          title={t('app.name')}
          aria-label={t('app.name')}
          aria-pressed={logoActive}
          data-shell="left-rail-logo"
          className={`flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-[6px] border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
            logoActive
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]'
              : 'border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          <span
            className={`font-display text-[19px] font-semibold leading-none tracking-[-0.03em] ${
              logoActive
                ? 'text-[var(--accent-primary-fg)]'
                : 'text-[var(--text-primary)]'
            }`}
          >
            S
          </span>
        </button>
      </div>

      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto py-1.5">
        {modules.map((mod, idx) => (
          <RailItem
            key={mod.id}
            mod={mod}
            idx={idx}
            drawerActive={activeIds.includes(mod.id)}
            showSlotIndices={showSlotIndices}
            onSelect={onSelect}
          />
        ))}
      </div>

      {extras.length > 0 && (
        <div className="flex w-full shrink-0 flex-col items-center gap-1 border-t border-[var(--border-subtle)] py-1.5 empty:hidden">
          {extras.map((Extra, index) => (
            <Extra key={index} />
          ))}
        </div>
      )}
    </nav>
  );
}
