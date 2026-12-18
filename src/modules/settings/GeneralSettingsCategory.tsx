import { useI18n } from '@/lib/i18n';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { ReadoutRow } from '@/components/ui';
import { ToggleRow } from './Controls';

export function GeneralSettingsCategory() {
  const { t } = useI18n();
  const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
  const rangeRingAlwaysVisible = useAppearanceStore(
    (s) => s.rangeRingAlwaysVisible
  );
  const setRangeRingAlwaysVisible = useAppearanceStore(
    (s) => s.setRangeRingAlwaysVisible
  );

  return (
    <div
      className="divide-y divide-[var(--border-subtle)]"
      data-settings-category="general"
    >
      <ToggleRow
        label={t('settings.rangeRingAlways')}
        hint={t('settings.rangeRingAlwaysHint')}
        checked={rangeRingAlwaysVisible}
        onChange={setRangeRingAlwaysVisible}
      />

      <div className="space-y-1.5 py-3">
        <ReadoutRow label={t('settings.version')} value={version} />
        <ReadoutRow label={t('settings.language')} value="Polski" />
        <ReadoutRow label={t('settings.theme')} value={t('settings.themeValue')} />
      </div>

      <div className="space-y-1.5 pt-3">
        <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
          {t('settings.aboutText')}
        </p>
        <p className="font-mono text-[10px] leading-relaxed text-[var(--text-subtle)]">
          {t('settings.languageValue')}
        </p>
      </div>
    </div>
  );
}
