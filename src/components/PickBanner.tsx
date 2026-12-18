import { Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cancelActivePick, useMapRuntime } from '@/lib/map/runtime';

/**
 * Pasek trybu wskazywania na mapie. Na telefonie szuflada chowa się na czas
 * dotknięcia mapy, więc podpowiedź i anulowanie muszą być widoczne nad mapą.
 */
export function PickBanner() {
  const { t } = useI18n();
  const picking = useMapRuntime((s) => s.activePickId !== null);
  const hint = useMapRuntime((s) => s.activePickHint);

  if (!picking) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-shell="pick-banner"
      className="salva-fade-in fixed z-40 flex max-w-[min(calc(100vw-76px),360px)] items-center gap-2 rounded-[8px] border border-[var(--status-clear)]/45 bg-[var(--surface-primary)]/95 py-1 pl-3 pr-1 shadow-[var(--shadow-popover)] backdrop-blur"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 100px)',
        left: '62px',
      }}
    >
      <Crosshair className="h-4 w-4 shrink-0 text-[var(--status-clear)]" />
      <span className="min-w-0 flex-1 text-[12px] leading-snug text-[var(--text-primary)]">
        {hint ?? t('pick.hint')}
      </span>
      <button
        type="button"
        onClick={() => cancelActivePick()}
        className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] px-2 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
      >
        {t('pick.cancel')}
      </button>
    </div>
  );
}
