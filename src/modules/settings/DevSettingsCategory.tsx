import { Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { openContextMenu } from '@/lib/contracts/contextMenu';
import { useDevPrefsStore, type ContextMenuVersion } from '@/lib/contracts/dev';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useLocationStore } from '@/lib/contracts/location';
import { formatMgrs, formatWgs84 } from '@/lib/geo/coords';
import { getCanvasSize } from '@/lib/map/api';
import { ReadoutRow } from '@/components/ui';
import { ToggleRow } from './Controls';

const CONTEXT_MENU_VERSIONS: ContextMenuVersion[] = ['v1', 'v2', 'v3'];

const ROW_ACTION_CLASS =
  'flex min-h-[48px] w-full cursor-pointer items-center gap-2 py-2.5 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40';

export function DevSettingsCategory() {
  const { t } = useI18n();
  const showRailSlots = useDevPrefsStore((s) => s.showRailSlots);
  const showMenuSlots = useDevPrefsStore((s) => s.showMenuSlots);
  const contextMenuVersion = useDevPrefsStore((s) => s.contextMenuVersion);
  const showManualLocationButton = useDevPrefsStore(
    (s) => s.showManualLocationButton
  );
  const setShowRailSlots = useDevPrefsStore((s) => s.setShowRailSlots);
  const setShowMenuSlots = useDevPrefsStore((s) => s.setShowMenuSlots);
  const setContextMenuVersion = useDevPrefsStore(
    (s) => s.setContextMenuVersion
  );
  const setShowManualLocationButton = useDevPrefsStore(
    (s) => s.setShowManualLocationButton
  );
  const hideTargetArea = useAppearanceStore((s) => s.hideTargetArea);
  const setHideTargetArea = useAppearanceStore((s) => s.setHideTargetArea);
  const mock = useLocationStore((s) => s.mock);
  const position = useLocationStore((s) => s.position);

  const handlePreview = () => {
    const size = getCanvasSize();
    openContextMenu({
      x: Math.round((size.width || 320) / 2),
      y: Math.round((size.height || 320) / 2),
      forceIndices: true,
    });
  };

  return (
    <div data-settings-category="dev">
      <div className="divide-y divide-[var(--border-subtle)]">
        <ToggleRow
          label={t('dev.railSlotsLabel')}
          hint={t('dev.railSlotsHint')}
          checked={showRailSlots}
          onChange={setShowRailSlots}
        />
        <ToggleRow
          label={t('dev.menuSlotsLabel')}
          hint={t('dev.menuSlotsHint')}
          checked={showMenuSlots}
          onChange={setShowMenuSlots}
        />
        <div className="space-y-2 py-2.5">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-primary)]">
              {t('dev.menuVersionLabel')}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {t('dev.menuVersionHint')}
            </div>
          </div>
          <div
            role="radiogroup"
            aria-label={t('dev.menuVersionLabel')}
            className="grid grid-cols-3 gap-1.5"
          >
            {CONTEXT_MENU_VERSIONS.map((version) => {
              const active = contextMenuVersion === version;
              return (
                <button
                  key={version}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setContextMenuVersion(version)}
                  className={cn(
                    'min-h-[44px] cursor-pointer rounded-[6px] border font-mono text-[11px] font-semibold uppercase transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]'
                  )}
                >
                  {version}
                </button>
              );
            })}
          </div>
        </div>
        <ToggleRow
          label={t('dev.hideTargetAreaLabel')}
          hint={t('dev.hideTargetAreaHint')}
          checked={hideTargetArea}
          onChange={setHideTargetArea}
        />
        <button
          type="button"
          onClick={handlePreview}
          className={ROW_ACTION_CLASS}
        >
          <Crosshair className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <span className="flex-1">{t('dev.previewButton')}</span>
        </button>

        <ToggleRow
          label={t('dev.mockGpsLabel')}
          hint={t('dev.mockGpsHint')}
          checked={showManualLocationButton}
          onChange={setShowManualLocationButton}
        />

        {mock && position && (
          <div className="space-y-1.5 py-2.5">
            <ReadoutRow
              label={t('grids.mgrs')}
              value={formatMgrs(position.lat, position.lon, 1)}
              valueClassName="text-[var(--accent-cyan)]"
            />
            <ReadoutRow
              label={t('grids.wgs84')}
              value={formatWgs84(position.lat, position.lon, 5)}
            />
          </div>
        )}
      </div>
      <p className="pt-3 text-[10px] leading-relaxed text-[var(--text-muted)]">
        {t('dev.previewHint')}
      </p>
    </div>
  );
}
