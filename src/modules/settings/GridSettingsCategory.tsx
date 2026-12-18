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

const SYSTEM_LABEL_KEYS: Record<GridSystemId, MessageKey> = {
  mgrs: 'grids.mgrs',
  utm: 'grids.utm',
  wgs84: 'grids.wgs84',
};

const COLOR_KEYS: Record<GridHighlightColorId, MessageKey> = {
  neutral: 'grids.colors.neutral',
  teal: 'grids.colors.teal',
  green: 'grids.colors.green',
  orange: 'grids.colors.orange',
};

export function GridSettingsCategory() {
  const { t } = useI18n();
  const system = useGridPrefsStore((s) => s.system);
  const highlightColor = useGridPrefsStore((s) => s.highlightColor);
  const brightness = useGridPrefsStore((s) => s.brightness);
  const autoContrast = useGridPrefsStore((s) => s.autoContrast);
  const setSystem = useGridPrefsStore((s) => s.setSystem);
  const setHighlightColor = useGridPrefsStore((s) => s.setHighlightColor);
  const setBrightness = useGridPrefsStore((s) => s.setBrightness);

  const appearance = resolveGridAppearance({
    highlightColor,
    brightness,
    autoContrast,
  });

  return (
    <div className="space-y-2" data-settings-category="grids">
      <div
        role="group"
        aria-label={t('grids.systemsLabel')}
        className="grid grid-cols-3 gap-1.5"
      >
        {GRID_SYSTEMS.map((id) => {
          const selected = system === id;
          const label = t(SYSTEM_LABEL_KEYS[id]);
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSystem(id)}
              aria-pressed={selected}
              data-grid-system={id}
              className={cn(
                'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border px-1 font-mono text-xs tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                selected
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-primary-fg)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div
        role="group"
        aria-label={t('grids.colorLabel')}
        className="grid grid-cols-4 gap-1.5"
      >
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

      <div
        role="group"
        aria-label={t('grids.brightnessLabel')}
        className="grid grid-cols-4 gap-1.5"
      >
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
                'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border px-1 font-mono text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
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

      {appearance.effectiveBrightness !== brightness && (
        <div className="text-right font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
          {t('grids.brightnessAdjusted', {
            base: brightness,
            effective: appearance.effectiveBrightness,
          })}
        </div>
      )}
    </div>
  );
}
