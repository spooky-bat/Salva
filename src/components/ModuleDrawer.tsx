import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useI18n } from '@/lib/i18n';
import type { SalvaModule } from '@/lib/modules/types';

export function ModuleDrawer({
  module: mod,
  onClose,
  hidden = false,
}: {
  module: SalvaModule;
  onClose: () => void;
  /** Ukrywa szufladę bez odmontowania panelu (zachowuje tryb wskazywania). */
  hidden?: boolean;
}) {
  const { t } = useI18n();
  const Icon = mod.icon;
  const Panel = mod.Panel;
  if (!Panel) return null;

  const twoColumn = mod.drawerLayout === 'two-column';
  const compactDrawer = twoColumn && mod.drawerWidth === 'compact';

  return (
    <aside
      data-module-drawer={mod.id}
      data-drawer-two-column={twoColumn ? 'true' : undefined}
      className={cn(
        'salva-drawer-enter relative z-30 flex h-full shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--surface-primary)]',
        twoColumn
          ? compactDrawer
            ? 'w-[min(436px,calc(100vw-118px))] md:w-[420px]'
            : 'w-[min(560px,calc(100vw-118px))] md:w-[420px]'
          : 'w-[min(340px,calc(100vw-118px))] md:w-[420px]',
        hidden && 'hidden'
      )}
      style={
        twoColumn
          ? { paddingTop: 'env(safe-area-inset-top, 0px)' }
          : undefined
      }
    >
      {twoColumn ? (
        <>
          <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] px-3">
            <div className="flex min-w-0 items-center gap-2">
              <Icon className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />
              <h2 className="truncate font-[family-name:var(--font-display)] text-xs font-semibold uppercase tracking-[0.05em] text-[var(--text-primary)]">
                {t(mod.titleKey)}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              title={t('common.collapse')}
              aria-label={t('common.collapse')}
              className="-mr-1.5 flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-transparent text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          </header>
          <div className="flex min-h-0 flex-1 flex-row overflow-hidden">
            <Panel />
          </div>
        </>
      ) : (
        <>
          <header
            className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-2"
            style={{
              paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <Icon className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
              <h2 className="truncate text-[13px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                {t(mod.titleKey)}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              title={t('common.collapse')}
              aria-label={t('common.collapse')}
              className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[6px] border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          </header>

          <div
            className="min-h-0 flex-1 overflow-y-auto px-3 py-3"
            style={{
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
            }}
          >
            <Panel />
          </div>
        </>
      )}
    </aside>
  );
}
