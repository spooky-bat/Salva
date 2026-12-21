import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { MapTextModal } from '@/components/MapTextModal';

const DANGER_BUTTON_CLASS =
  'flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--status-blocked)] px-3 text-xs font-medium text-[var(--status-blocked)] transition-colors hover:bg-[var(--status-blocked)]/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]';
const SECONDARY_BUTTON_CLASS =
  'flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]';
const PRIMARY_BUTTON_CLASS =
  'flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40';

export function DeleteGroupDialog({
  group,
  onConfirm,
  onClose,
}: {
  group: number;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const title = t('fireAreas.deleteGroupTitle', { n: group });

  return (
    <MapTextModal ariaLabel={title} onClose={onClose}>
      <p className="mb-2 text-xs leading-relaxed text-[var(--text-primary)]">
        {title} {t('fireAreas.deleteGroupBody')}
      </p>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={onClose}
          className={SECONDARY_BUTTON_CLASS}
        >
          {t('fireAreas.cancel')}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          data-fire-areas-confirm-delete
          className={DANGER_BUTTON_CLASS}
        >
          {t('fireAreas.delete')}
        </button>
      </div>
    </MapTextModal>
  );
}

export function AreaDialog({
  seq,
  initialName,
  onSave,
  onDelete,
  onClose,
}: {
  seq: number;
  initialName: string;
  onSave: (name: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();

  const submit = () => {
    if (!trimmed) return;
    onSave(trimmed);
  };

  return (
    <MapTextModal
      ariaLabel={t('fireAreas.areaLabel', { n: seq })}
      onClose={onClose}
    >
      <div className="relative mb-2">
        <input
          id="fire-areas-area-name"
          type="text"
          value={name}
          autoFocus
          placeholder={t('fireAreas.areaNameLabel')}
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
        <button type="button" onClick={onClose} className={SECONDARY_BUTTON_CLASS}>
          {t('fireAreas.cancel')}
        </button>
        <button
          type="button"
          onClick={onDelete}
          data-fire-areas-confirm-delete
          className={DANGER_BUTTON_CLASS}
        >
          {t('fireAreas.delete')}
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={!trimmed}
          data-fire-areas-save
          className={PRIMARY_BUTTON_CLASS}
        >
          {t('fireAreas.save')}
        </button>
      </div>
    </MapTextModal>
  );
}
