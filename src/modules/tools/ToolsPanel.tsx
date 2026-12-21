import { useEffect } from 'react';
import { MapPin, Ruler, RotateCcw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  azimuthDeg,
  distanceM,
  formatDistanceM,
  formatElevM,
} from '@/lib/geo/geometry';
import { formatAzimuthWithUnit } from '@/lib/geo/azimuth';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useMapRuntime } from '@/lib/map/runtime';
import {
  ActionButton,
  FieldLabel,
  Notice,
  ReadoutRow,
  SectionCard,
  inputClass,
} from '@/components/ui';
import { useToolsStore } from './store';

export function ToolsPanel() {
  const { t } = useI18n();
  const azimuthMils = useAppearanceStore((s) => s.azimuthMils);
  const mapReady = useMapRuntime((s) => s.ready);
  const pickMode = useToolsStore((s) => s.pickMode);
  const measureStart = useToolsStore((s) => s.measureStart);
  const measureEnd = useToolsStore((s) => s.measureEnd);
  const markerLabel = useToolsStore((s) => s.markerLabel);
  const lastSavedMarker = useToolsStore((s) => s.lastSavedMarker);
  const setPickMode = useToolsStore((s) => s.setPickMode);
  const setMarkerLabel = useToolsStore((s) => s.setMarkerLabel);
  const resetMeasure = useToolsStore((s) => s.resetMeasure);

  useEffect(
    () => () => {
      useToolsStore.getState().setPickMode('idle');
    },
    []
  );

  const measureActive = pickMode === 'measure';
  const markerActive = pickMode === 'marker';

  const measureHint = measureActive
    ? measureStart
      ? t('tools.measureActiveEnd')
      : t('tools.measureActiveStart')
    : null;

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
        {t('tools.description')}
      </p>

      <SectionCard title={t('tools.measureSection')}>
        <ActionButton
          variant={measureActive ? 'primary' : 'secondary'}
          disabled={!mapReady}
          onClick={() => setPickMode(measureActive ? 'idle' : 'measure')}
          aria-pressed={measureActive}
        >
          <Ruler className="h-4 w-4" />
          {t('tools.measurePick')}
        </ActionButton>

        {measureHint && <Notice tone="ok">{measureHint}</Notice>}
        {!measureActive && !measureStart && (
          <Notice>{t('tools.measureNone')}</Notice>
        )}

        {measureStart && (
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5">
            {measureEnd ? (
              <>
                <ReadoutRow
                  label={t('tools.measureDistance')}
                  value={formatDistanceM(distanceM(measureStart, measureEnd))}
                  valueClassName="text-[var(--text-primary)]"
                />
                <ReadoutRow
                  label={t('tools.measureAzimuth')}
                  value={formatAzimuthWithUnit(
                    azimuthDeg(measureStart, measureEnd),
                    azimuthMils
                  )}
                  valueClassName="text-[var(--accent-cyan)]"
                />
                <ReadoutRow
                  label={t('tools.measureElevStart')}
                  value={formatElevM(measureStart.elevM)}
                />
                <ReadoutRow
                  label={t('tools.measureElevEnd')}
                  value={formatElevM(measureEnd.elevM)}
                />
              </>
            ) : (
              <ReadoutRow
                label={t('tools.measureElevStart')}
                value={formatElevM(measureStart.elevM)}
              />
            )}
            <ActionButton variant="ghost" onClick={resetMeasure}>
              <RotateCcw className="h-4 w-4" />
              {t('tools.measureReset')}
            </ActionButton>
          </div>
        )}
      </SectionCard>

      <SectionCard title={t('tools.markerSection')}>
        <div className="space-y-1.5">
          <FieldLabel htmlFor="tools-marker-label">
            {t('tools.markerLabel')}
          </FieldLabel>
          <input
            id="tools-marker-label"
            type="text"
            value={markerLabel}
            maxLength={48}
            onChange={(e) => setMarkerLabel(e.target.value)}
            placeholder={t('tools.markerPlaceholder')}
            className={inputClass}
          />
        </div>
        <ActionButton
          variant={markerActive ? 'primary' : 'secondary'}
          disabled={!mapReady}
          onClick={() => setPickMode(markerActive ? 'idle' : 'marker')}
          aria-pressed={markerActive}
        >
          <MapPin className="h-4 w-4" />
          {markerActive ? t('tools.markerPickActive') : t('tools.markerPick')}
        </ActionButton>
        {lastSavedMarker && (
          <Notice tone="ok">
            {t('tools.markerSaved')} ({lastSavedMarker})
          </Notice>
        )}
      </SectionCard>
    </div>
  );
}
