import { Download, Trash2 } from 'lucide-react';
import type { Feature } from 'geojson';
import { useI18n, type MessageKey } from '@/lib/i18n';
import {
  useGeoJsonStore,
  type SalvaFeatureProps,
} from '@/lib/contracts/geojson';
import { formatWgs84 } from '@/lib/geo/coords';
import {
  ActionButton,
  Notice,
  SectionCard,
} from '@/components/ui';

function featureKind(feature: Feature): string {
  const kind = feature.properties?.kind as string | undefined;
  if (kind === 'marker') return 'draw.kind.marker';
  if (kind === 'line') return 'draw.kind.line';
  if (kind === 'polygon') return 'draw.kind.polygon';
  return 'draw.kind.other';
}

function featureSummary(feature: Feature): string {
  if (feature.geometry.type === 'Point') {
    const [lon, lat] = feature.geometry.coordinates;
    const label = (feature.properties as SalvaFeatureProps | null)?.label;
    return [label, formatWgs84(lat, lon, 5)].filter(Boolean).join(' · ');
  }
  const label = (feature.properties as SalvaFeatureProps | null)?.label;
  return label || feature.geometry.type;
}

export function DrawPanel() {
  const { t } = useI18n();
  const features = useGeoJsonStore((s) => s.features);
  const removeFeature = useGeoJsonStore((s) => s.removeFeature);
  const clear = useGeoJsonStore((s) => s.clear);

  const handleExport = () => {
    const fc = { type: 'FeatureCollection', features };
    const blob = new Blob([JSON.stringify(fc, null, 2)], {
      type: 'application/geo+json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    a.href = url;
    a.download = `salva-warstwy-${stamp}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
        {t('draw.description')}
      </p>

      <SectionCard title={`${t('draw.title')} (${features.length})`}>
        {features.length === 0 ? (
          <Notice>{t('draw.empty')}</Notice>
        ) : (
          <ul className="space-y-2">
            {[...features].reverse().map((feature) => {
              const id = feature.id as string;
              return (
                <li
                  key={id}
                  className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                      {t(featureKind(feature) as MessageKey)}
                    </div>
                    <div className="truncate font-mono text-[11px] text-[var(--text-primary)]">
                      {featureSummary(feature)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFeature(id)}
                    title={t('draw.removeOne')}
                    aria-label={t('draw.removeOne')}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[6px] border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--status-blocked)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid grid-cols-1 gap-2 pt-0.5">
          <ActionButton onClick={handleExport} disabled={features.length === 0}>
            <Download className="h-4 w-4" />
            {t('draw.export')}
          </ActionButton>
          <ActionButton
            variant="ghost"
            onClick={clear}
            disabled={features.length === 0}
          >
            <Trash2 className="h-4 w-4" />
            {t('draw.clear')}
          </ActionButton>
        </div>
      </SectionCard>
    </div>
  );
}
