import { useI18n } from '@/lib/i18n';
import { ReadoutRow } from '@/components/ui';
import { CategoryCard, CategoryLabel } from './Controls';

export function GeneralSettingsCategory() {
  const { t } = useI18n();
  const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';

  return (
    <div className="space-y-3" data-settings-category="general">
      <section className="space-y-1.5">
        <CategoryLabel>{t('settings.title')}</CategoryLabel>
        <CategoryCard className="space-y-1.5 p-3">
          <ReadoutRow label={t('settings.version')} value={version} />
          <ReadoutRow label={t('settings.language')} value="Polski" />
          <ReadoutRow label={t('settings.theme')} value={t('settings.themeValue')} />
        </CategoryCard>
      </section>

      <section className="space-y-1.5">
        <CategoryLabel>{t('settings.about')}</CategoryLabel>
        <CategoryCard className="space-y-1.5 p-3">
          <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
            {t('settings.aboutText')}
          </p>
          <p className="font-mono text-[10px] leading-relaxed text-[var(--text-subtle)]">
            {t('settings.languageValue')}
          </p>
        </CategoryCard>
      </section>
    </div>
  );
}
