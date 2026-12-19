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
 * W trybie `center` (środek widoku): podpowiedź jest pod lewą linią wiodącą
 * celownika, a „Zatwierdź” jest wyśrodkowany na pionowej linii wiodącej
 * celownika (na dole mapy), „Anuluj” obok po prawej.
 */
export function PickBanner() {
  const { t } = useI18n();
  const picking = useMapRuntime((s) => s.activePickId !== null);
  const hint = useMapRuntime((s) => s.activePickHint);
  const mode = useMapRuntime((s) => s.activePickMode);
  const showBanner = useMapRuntime((s) => s.activePickShowBanner);
  const centerMode = mode === 'center';

  if (!picking || !showBanner) return null;

  if (centerMode) {
    return (
      <>
        {/* Podpowiedź pod lewą linią wiodącą celownika */}
        <span
          role="status"
          aria-live="polite"
          data-shell="pick-hint"
          data-pick-mode="center"
          className="salva-fade-in pointer-events-auto absolute z-40 flex max-w-[calc(50%_-_16px)] select-text items-center gap-1.5 border-0 bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] text-[var(--text-primary)] backdrop-blur-sm"
          style={{
            top: 'calc(50% + 10px)',
            left: '8px',
          }}
        >
          <Crosshair className="pointer-events-none h-3.5 w-3.5 shrink-0 select-none text-[var(--status-clear)]" />
          <span className="min-w-0 select-text">{hint ?? t('pick.hint')}</span>
        </span>

        {/* Akcje u dołu: „Zatwierdź” wyśrodkowany na pionowej linii wiodącej celownika */}
        <div
          role="status"
          aria-live="polite"
          data-shell="pick-banner"
          data-pick-mode="center"
          className="salva-fade-in pointer-events-none absolute inset-x-0 z-40 grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 px-2"
          style={{
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)',
            left: '50%',
            width: '100%',
            transform: 'translateX(-50%)',
          }}
        >
          <span aria-hidden="true" />
          <button
            type="button"
            onClick={() => confirmActivePick()}
            data-pick-confirm
            className="pointer-events-auto flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 px-2.5 text-[12px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-popover)] backdrop-blur transition-colors hover:border-[var(--border-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
          >
            {t('pick.confirm')}
          </button>
          <button
            type="button"
            onClick={() => cancelActivePick()}
            data-pick-cancel
            className="pointer-events-auto flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center justify-self-start rounded-[6px] px-2 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
          >
            {t('pick.cancel')}
          </button>
        </div>
      </>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-shell="pick-banner"
      data-pick-mode="tap"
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
