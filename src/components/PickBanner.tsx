import { Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  cancelActivePick,
  confirmActivePick,
  useMapRuntime,
} from '@/lib/map/runtime';

/**
 * Pasek trybu wskazywania na mapie. Na telefonie szuflada chowa się na czas
 * wskazywania, więc podpowiedź i akcje (Anuluj / Zatwierdź) są nad mapą.
 * Przycisk „Zatwierdź” pojawia się tylko w trybie `center` (środek widoku).
 */
export function PickBanner() {
  const { t } = useI18n();
  const picking = useMapRuntime((s) => s.activePickId !== null);
  const hint = useMapRuntime((s) => s.activePickHint);
  const mode = useMapRuntime((s) => s.activePickMode);
  const showBanner = useMapRuntime((s) => s.activePickShowBanner);
  const centerMode = mode === 'center';

  if (!picking || !showBanner) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-shell="pick-banner"
      data-pick-mode={centerMode ? 'center' : 'tap'}
      className="salva-fade-in absolute z-40 flex max-w-[min(calc(100%_-_20px),420px)] -translate-x-1/2 items-center gap-1.5 rounded-[8px] border border-[var(--status-clear)]/45 bg-[var(--surface-primary)]/95 py-1 pl-3 pr-1 shadow-[var(--shadow-popover)] backdrop-blur"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)',
        left: '50%',
      }}
    >
      <Crosshair className="h-4 w-4 shrink-0 text-[var(--status-clear)]" />
      <span className="min-w-0 flex-1 text-[12px] leading-snug text-[var(--text-primary)]">
        {hint ?? t('pick.hint')}
      </span>
      {centerMode && (
        <button
          type="button"
          onClick={() => confirmActivePick()}
          className="flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--accent-primary)] px-2.5 text-[12px] font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        >
          {t('pick.confirm')}
        </button>
      )}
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
