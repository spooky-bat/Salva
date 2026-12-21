import { Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { MapHint } from './MapHint';
import {
  cancelCursor,
  confirmCursor,
  useCursorStore,
} from '@/lib/contracts/cursor';

/**
 * Pasek aktywnej sesji kursora: podpowiedź pod lewą linią wiodącą celownika
 * oraz „Zatwierdź” (wyśrodkowane na pionowej linii wiodącej, na dole mapy)
 * i „Anuluj” obok. Wybór odbywa się wyłącznie kursorem (środek widoku).
 */
export function CursorBanner() {
  const { t } = useI18n();
  const active = useCursorStore((s) => s.activeId !== null);
  const hint = useCursorStore((s) => s.hint);
  const showBanner = useCursorStore((s) => s.showBanner);

  if (!active || !showBanner) return null;

  return (
    <>
      <MapHint shell="pick-hint" attrs={{ 'data-pick-mode': 'center' }}>
        <Crosshair className="pointer-events-none h-3.5 w-3.5 shrink-0 select-none text-[var(--status-clear)]" />
        <span className="min-w-0 select-text">{hint ?? t('pick.hint')}</span>
      </MapHint>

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
          onClick={() => confirmCursor()}
          data-pick-confirm
          className="pointer-events-auto flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 px-2.5 text-[12px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-popover)] backdrop-blur transition-colors hover:border-[var(--border-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        >
          {t('pick.confirm')}
        </button>
        <button
          type="button"
          onClick={() => cancelCursor()}
          data-pick-cancel
          className="pointer-events-auto flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center justify-self-start rounded-[6px] px-2 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        >
          {t('pick.cancel')}
        </button>
      </div>
    </>
  );
}
