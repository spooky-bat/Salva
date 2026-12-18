import { useI18n } from '@/lib/i18n';
import { ReadoutRow, SectionCard } from '@/components/ui';

export function SettingsPanel() {
  const { t } = useI18n();
  const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';

  return (
    <div className="space-y-3">
      <SectionCard title={t('settings.title')}>
        <div className="space-y-1.5">
          <ReadoutRow label={t('settings.version')} value={version} />
          <ReadoutRow label={t('settings.language')} value="Polski" />
          <ReadoutRow label={t('settings.theme')} value={t('settings.themeValue')} />
        </div>
      </SectionCard>

      <SectionCard title={t('settings.about')}>
        <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
          {t('settings.aboutText')}
        </p>
        <p className="font-mono text-[10px] leading-relaxed text-[var(--text-subtle)]">
          {t('settings.languageValue')}
        </p>
      </SectionCard>
    </div>
  );
}
