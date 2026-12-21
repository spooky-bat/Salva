import { useI18n } from '@/lib/i18n';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useLocationStore } from '@/lib/contracts/location';
import { Notice, ReadoutRow } from '@/components/ui';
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
  const azimuthMils = useAppearanceStore((s) => s.azimuthMils);
  const setAzimuthMils = useAppearanceStore((s) => s.setAzimuthMils);
  const showSplash = useAppearanceStore((s) => s.showSplash);
  const setShowSplash = useAppearanceStore((s) => s.setShowSplash);
  const rapidFireEnabled = useAppearanceStore((s) => s.rapidFireEnabled);
  const setRapidFireEnabled = useAppearanceStore(
    (s) => s.setRapidFireEnabled
  );
  const mapPerformanceMode = useAppearanceStore((s) => s.mapPerformanceMode);
  const setMapPerformanceMode = useAppearanceStore(
    (s) => s.setMapPerformanceMode
  );
  const lastSalvoFloating = useAppearanceStore((s) => s.lastSalvoFloating);
  const setLastSalvoFloating = useAppearanceStore(
    (s) => s.setLastSalvoFloating
  );
  const anchorAimToLocation = useAppearanceStore(
    (s) => s.anchorAimToLocation
  );
  const setAnchorAimToLocation = useAppearanceStore(
    (s) => s.setAnchorAimToLocation
  );
  const hasPosition = useLocationStore((s) => Boolean(s.position));

  return (
    <div
      className="divide-y divide-[var(--border-subtle)]"
      data-settings-category="general"
    >
      <ToggleRow
        label={t('settings.showSplash')}
        hint={t('settings.showSplashHint')}
        checked={showSplash}
        onChange={setShowSplash}
      />

      <ToggleRow
        label={t('settings.rapidFire')}
        hint={t('settings.rapidFireHint')}
        checked={rapidFireEnabled}
        onChange={setRapidFireEnabled}
      />

      <ToggleRow
        label={t('settings.mapPerformanceMode')}
        hint={t('settings.mapPerformanceModeHint')}
        checked={mapPerformanceMode}
        onChange={setMapPerformanceMode}
      />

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

      <ToggleRow
        label={t('settings.azimuthMils')}
        hint={t('settings.azimuthMilsHint')}
        checked={azimuthMils}
        onChange={setAzimuthMils}
      />

      <ToggleRow
        label={t('settings.lastSalvoFloating')}
        hint={t('settings.lastSalvoFloatingHint')}
        checked={lastSalvoFloating}
        onChange={setLastSalvoFloating}
      />

      <div data-anchor-aim-group>
        <ToggleRow
          label={t('settings.anchorAim')}
          hint={t('settings.anchorAimHint')}
          checked={anchorAimToLocation}
          onChange={setAnchorAimToLocation}
        />
        {anchorAimToLocation && !hasPosition && (
          <div className="pb-2.5">
            <Notice tone="warn">{t('settings.anchorAimNoPosition')}</Notice>
          </div>
        )}
      </div>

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
