import { Compass, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  requestObserverAzimuth,
  type ContextMenuTarget,
} from '@/lib/contracts/contextMenu';

/**
 * Menu kontekstowe obserwatora (celownik nad obserwatorem): otwierane PPM lub
 * długim przytrzymaniem. Pierwsza opcja to „Azymut obserwacji”.
 * Renderowane w tym samym miejscu/contenerze co pozostałe menu kontekstowe.
 */
export function ObserverContextMenu({
  target,
  onClose,
}: {
  target: ContextMenuTarget;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const observerId = target.observerId;
  if (!observerId) return null;

  return (
    <div
      role="menu"
      aria-label={t('observers.menuAriaLabel')}
      data-observer-context-menu
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="pointer-events-auto absolute inset-0 z-[35] select-none touch-none"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-transparent"
      />
      <div
        className="absolute z-10 flex items-center gap-1 border border-[var(--border-hover)] bg-[var(--surface-elevated)] p-1 font-mono text-[11px] text-[var(--text-primary)]"
        style={{
          left: `${Math.max(8, Math.min(target.x, 99999))}px`,
          top: `${Math.max(8, target.y)}px`,
          transform: 'translate(-50%, -50%)',
        }}
      >
        <button
          type="button"
          role="menuitem"
          data-observer-action="azimuth"
          onClick={(e) => {
            e.stopPropagation();
            requestObserverAzimuth(observerId);
            onClose();
          }}
          className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-none px-2.5 text-left text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--status-clear)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        >
          <Compass className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">
            {t('observers.azimuthMenuOption')}
          </span>
        </button>
        <button
          type="button"
          onClick={onClose}
          title={t('common.close')}
          aria-label={t('common.close')}
          className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-none text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
