import { Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { openContextMenu } from '@/lib/contracts/contextMenu';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { ToggleRow } from './Controls';

export function DevSettingsCategory() {
  const { t } = useI18n();
  const showRailSlots = useDevPrefsStore((s) => s.showRailSlots);
  const showMenuSlots = useDevPrefsStore((s) => s.showMenuSlots);
  const setShowRailSlots = useDevPrefsStore((s) => s.setShowRailSlots);
  const setShowMenuSlots = useDevPrefsStore((s) => s.setShowMenuSlots);

  const handlePreview = () => {
    openContextMenu({
      x: Math.round(window.innerWidth / 2),
      y: Math.round(window.innerHeight / 2),
      forceIndices: true,
    });
  };

  return (
    <div data-settings-category="dev">
      <div className="divide-y divide-[var(--border-subtle)]">
        <ToggleRow
          label={t('dev.railSlotsLabel')}
          hint={t('dev.railSlotsHint')}
          checked={showRailSlots}
          onChange={setShowRailSlots}
        />
        <ToggleRow
          label={t('dev.menuSlotsLabel')}
          hint={t('dev.menuSlotsHint')}
          checked={showMenuSlots}
          onChange={setShowMenuSlots}
        />
        <button
          type="button"
          onClick={handlePreview}
          className="flex min-h-[48px] w-full cursor-pointer items-center gap-2 py-2.5 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        >
          <Crosshair className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <span className="flex-1">{t('dev.previewButton')}</span>
        </button>
      </div>
      <p className="pt-3 text-[10px] leading-relaxed text-[var(--text-muted)]">
        {t('dev.previewHint')}
      </p>
    </div>
  );
}
