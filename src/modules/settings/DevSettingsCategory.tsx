import { Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { openContextMenu } from '@/lib/contracts/contextMenu';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { ActionButton } from '@/components/ui';
import { CategoryCard, ToggleRow } from './Controls';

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
    <div className="space-y-2" data-settings-category="dev">
      <CategoryCard>
        <ToggleRow
          label={t('dev.railSlotsLabel')}
          hint={t('dev.railSlotsHint')}
          checked={showRailSlots}
          onChange={setShowRailSlots}
        />
      </CategoryCard>

      <CategoryCard>
        <ToggleRow
          label={t('dev.menuSlotsLabel')}
          hint={t('dev.menuSlotsHint')}
          checked={showMenuSlots}
          onChange={setShowMenuSlots}
        />
      </CategoryCard>

      <CategoryCard className="space-y-2 p-2.5">
        <ActionButton variant="secondary" onClick={handlePreview}>
          <Crosshair className="h-4 w-4 shrink-0" />
          {t('dev.previewButton')}
        </ActionButton>
        <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">
          {t('dev.previewHint')}
        </p>
      </CategoryCard>
    </div>
  );
}
