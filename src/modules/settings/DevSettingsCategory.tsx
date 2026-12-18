import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import {
  RADIAL_MENU_SHAPES,
  useDevPrefsStore,
  type RadialMenuShape,
} from '@/lib/contracts/dev';
import { CategoryCard, ToggleRow } from './Controls';

const SHAPE_LABEL_KEYS: Record<
  RadialMenuShape,
  'dev.shape.circle' | 'dev.shape.hexagon' | 'dev.shape.sector'
> = {
  circle: 'dev.shape.circle',
  hexagon: 'dev.shape.hexagon',
  sector: 'dev.shape.sector',
};

export function DevSettingsCategory() {
  const { t } = useI18n();
  const showRailSlots = useDevPrefsStore((s) => s.showRailSlots);
  const radialPreviewOpen = useDevPrefsStore((s) => s.radialPreviewOpen);
  const radialShape = useDevPrefsStore((s) => s.radialShape);
  const setShowRailSlots = useDevPrefsStore((s) => s.setShowRailSlots);
  const setRadialPreviewOpen = useDevPrefsStore(
    (s) => s.setRadialPreviewOpen
  );
  const setRadialShape = useDevPrefsStore((s) => s.setRadialShape);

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
          label={t('dev.radialPreviewLabel')}
          hint={t('dev.radialPreviewHint')}
          checked={radialPreviewOpen}
          onChange={setRadialPreviewOpen}
        />
      </CategoryCard>

      <CategoryCard className="space-y-2 p-2.5">
        <div className="px-0.5 text-xs font-medium text-[var(--text-primary)]">
          {t('dev.radialShapeLabel')}
        </div>
        <div
          role="group"
          aria-label={t('dev.radialShapeLabel')}
          className="grid grid-cols-3 gap-1.5"
        >
          {RADIAL_MENU_SHAPES.map((shape) => {
            const selected = radialShape === shape;
            return (
              <button
                key={shape}
                type="button"
                onClick={() => setRadialShape(shape)}
                aria-pressed={selected}
                data-radial-shape={shape}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border px-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-primary-fg)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                )}
              >
                {t(SHAPE_LABEL_KEYS[shape])}
              </button>
            );
          })}
        </div>
      </CategoryCard>

      <p className="px-1 text-[10px] leading-relaxed text-[var(--text-muted)]">
        {t('dev.note')}
      </p>
    </div>
  );
}
