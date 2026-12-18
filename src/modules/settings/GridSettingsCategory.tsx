import { useI18n, type MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import {
  GRID_BRIGHTNESS_LEVELS,
  GRID_HIGHLIGHT_ORDER,
  GRID_HIGHLIGHT_SWATCH,
  GRID_SYSTEMS,
  resolveGridAppearance,
  useGridPrefsStore,
  type GridHighlightColorId,
  type GridSystemId,
} from '@/lib/contracts/grids';
import { CategoryCard, CategoryLabel, ToggleRow } from './Controls';

const LABEL_KEYS: Record<GridSystemId, MessageKey> = {
  mgrs: 'grids.mgrs',
  utm: 'grids.utm',
  wgs84: 'grids.wgs84',
};

const HINT_KEYS: Record<GridSystemId, MessageKey> = {
  mgrs: 'grids.hint.mgrs',
  utm: 'grids.hint.utm',
  wgs84: 'grids.hint.wgs84',
};

const COLOR_KEYS: Record<GridHighlightColorId, MessageKey> = {
  neutral: 'grids.colors.neutral',
  teal: 'grids.colors.teal',
  green: 'grids.colors.green',
  orange: 'grids.colors.orange',
};

export function GridSettingsCategory() {
  const { t } = useI18n();
  const enabled = useGridPrefsStore((s) => s.enabled);
  const highlightColor = useGridPrefsStore((s) => s.highlightColor);
  const brightness = useGridPrefsStore((s) => s.brightness);
  const autoContrast = useGridPrefsStore((s) => s.autoContrast);
  const setGridEnabled = useGridPrefsStore((s) => s.setGridEnabled);
  const setHighlightColor = useGridPrefsStore((s) => s.setHighlightColor);
  const setBrightness = useGridPrefsStore((s) => s.setBrightness);
  const setAutoContrast = useGridPrefsStore((s) => s.setAutoContrast);

  const appearance = resolveGridAppearance({
    highlightColor,
    brightness,
    autoContrast,
  });

  return (
    <div className="space-y-3" data-settings-category="grids">
      <section className="space-y-1.5">
        <CategoryLabel>{t('grids.systemsLabel')}</CategoryLabel>
        <CategoryCard>
          {GRID_SYSTEMS.map((id, index) => (
            <div
              key={id}
              className={cn(
                index > 0 && 'border-t border-[var(--border-subtle)]'
              )}
            >
              <ToggleRow
                label={t(LABEL_KEYS[id])}
                hint={t(HINT_KEYS[id])}
                checked={enabled[id]}
                onChange={(next) => setGridEnabled(id, next)}
              />
            </div>
          ))}
        </CategoryCard>
      </section>

      <CategoryCard>
        <ToggleRow
          label={t('grids.autoContrast')}
          hint={t('grids.autoContrastHint')}
          checked={autoContrast}
          onChange={setAutoContrast}
        />
      </CategoryCard>

      <section className="space-y-1.5">
        <CategoryLabel>{t('grids.colorLabel')}</CategoryLabel>
        <div className="grid grid-cols-4 gap-1.5">
          {GRID_HIGHLIGHT_ORDER.map((colorId) => {
            const selected = highlightColor === colorId;
            const name = t(COLOR_KEYS[colorId]);
            return (
              <button
                key={colorId}
                type="button"
                onClick={() => setHighlightColor(colorId)}
                aria-pressed={selected}
                aria-label={name}
                title={name}
                data-grid-color={colorId}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--surface-elevated)] ring-1 ring-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)]'
                )}
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: GRID_HIGHLIGHT_SWATCH[colorId] }}
                  className="h-6 w-6 shrink-0 rounded-[4px] border border-[var(--border-strong)]"
                />
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <CategoryLabel>{t('grids.brightnessLabel')}</CategoryLabel>
          {autoContrast &&
            appearance.effectiveBrightness !== brightness && (
              <span className="font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
                {t('grids.brightnessAdjusted', {
                  base: brightness,
                  effective: appearance.effectiveBrightness,
                })}
              </span>
            )}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {GRID_BRIGHTNESS_LEVELS.map((level) => {
            const selected = brightness === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setBrightness(level)}
                aria-pressed={selected}
                data-grid-brightness={level}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border px-2 font-mono text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-primary-fg)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                )}
              >
                {level}%
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
