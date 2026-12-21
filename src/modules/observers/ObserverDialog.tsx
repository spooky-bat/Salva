import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pencil } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

const DANGER_BUTTON_CLASS =
  'flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--status-blocked)] px-3 text-xs font-medium text-[var(--status-blocked)] transition-colors hover:bg-[var(--status-blocked)]/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]';
const SECONDARY_BUTTON_CLASS =
  'flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]';
const PRIMARY_BUTTON_CLASS =
  'flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40';

/**
 * Modal obserwatora (styl prosty, bez blura i ramek poza szarą obwódką):
 * zmiana nazwy, usunięcie lub anulowanie. Renderowany portalem nad wszystkim.
 */
export function ObserverDialog({
  ariaLabel,
  initialName,
  placeholder,
  onSave,
  onDelete,
  onClose,
}: {
  ariaLabel: string;
  initialName: string;
  placeholder: string;
  onSave: (name: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const submit = () => {
    if (!trimmed) return;
    onSave(trimmed);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-transparent p-4"
      onClick={onClose}
      data-observer-modal-backdrop
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-observer-modal
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto w-[min(280px,calc(100vw-32px))] rounded-none border border-[var(--border-hover)] bg-[var(--surface-primary)] px-2.5 py-2 font-mono text-[10px] leading-[1.55] text-[var(--text-primary)]"
      >
        <div className="relative mb-2">
          <input
            id="observer-name"
            type="text"
            value={name}
            autoFocus
            placeholder={placeholder}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
            className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] py-2 pl-3 pr-9 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-subtle)] focus:border-[var(--border-hover)] focus-visible:ring-1 focus-visible:ring-[var(--border-ring)]"
          />
          <Pencil
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          />
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onClose}
            className={SECONDARY_BUTTON_CLASS}
          >
            {t('observers.cancel')}
          </button>
          <button
            type="button"
            onClick={onDelete}
            data-observer-confirm-delete
            className={DANGER_BUTTON_CLASS}
          >
            {t('observers.delete')}
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!trimmed}
            data-observer-save
            className={PRIMARY_BUTTON_CLASS}
          >
            {t('observers.save')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
