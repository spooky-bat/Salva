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
  const projectileAnimation = useAppearanceStore(
    (s) => s.projectileAnimation
  );
  const setProjectileAnimation = useAppearanceStore(
    (s) => s.setProjectileAnimation
  );
  const dispersionConeVisible = useAppearanceStore(
    (s) => s.dispersionConeVisible
  );
  const setDispersionConeVisible = useAppearanceStore(
    (s) => s.setDispersionConeVisible
  );
  const azimuthScaleVisible = useAppearanceStore((s) => s.azimuthScaleVisible);
  const setAzimuthScaleVisible = useAppearanceStore(
    (s) => s.setAzimuthScaleVisible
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

      <ToggleRow
        label={t('settings.projectileAnimation')}
        hint={t('settings.projectileAnimationHint')}
        checked={projectileAnimation}
        onChange={setProjectileAnimation}
      />

      <ToggleRow
        label={t('settings.dispersionConeVisible')}
        hint={t('settings.dispersionConeVisibleHint')}
        checked={dispersionConeVisible}
        onChange={setDispersionConeVisible}
      />

      <ToggleRow
        label={t('settings.azimuthScale')}
        hint={t('settings.azimuthScaleHint')}
        checked={azimuthScaleVisible}
        onChange={setAzimuthScaleVisible}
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
