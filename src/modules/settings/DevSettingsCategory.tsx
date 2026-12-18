import { Crosshair, LocateFixed } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { openContextMenu } from '@/lib/contracts/contextMenu';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { useLocationStore } from '@/lib/contracts/location';
import { formatMgrs, formatWgs84 } from '@/lib/geo/coords';
import {
  clearPickHandler,
  queryElevation,
  setPickHandler,
  useMapRuntime,
} from '@/lib/map/runtime';
import { ReadoutRow } from '@/components/ui';
import { ToggleRow } from './Controls';

const MOCK_PICK_ID = 'dev-mock-location';

const ROW_ACTION_CLASS =
  'flex min-h-[48px] w-full cursor-pointer items-center gap-2 py-2.5 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40';

export function DevSettingsCategory() {
  const { t } = useI18n();
  const showRailSlots = useDevPrefsStore((s) => s.showRailSlots);
  const showMenuSlots = useDevPrefsStore((s) => s.showMenuSlots);
  const setShowRailSlots = useDevPrefsStore((s) => s.setShowRailSlots);
  const setShowMenuSlots = useDevPrefsStore((s) => s.setShowMenuSlots);
  const mapReady = useMapRuntime((s) => s.ready);
  const mock = useLocationStore((s) => s.mock);
  const position = useLocationStore((s) => s.position);
  const clearMockPosition = useLocationStore((s) => s.clearMockPosition);

  const handlePreview = () => {
    openContextMenu({
      x: Math.round(window.innerWidth / 2),
      y: Math.round(window.innerHeight / 2),
      forceIndices: true,
    });
  };

  const startMockPick = () => {
    setPickHandler(
      MOCK_PICK_ID,
      (lat, lon, elevM) => {
        useLocationStore.getState().setMockPosition(lat, lon, elevM);
        clearPickHandler(MOCK_PICK_ID);
      },
      { hint: t('dev.mockPickHint') }
    );
  };

  const handleMockToggle = (next: boolean) => {
    if (!next) {
      clearMockPosition();
      return;
    }
    startMockPick();
  };

  const handleSetAtMapCenter = () => {
    const map = useMapRuntime.getState().map;
    if (!map) return;
    const center = map.getCenter();
    useLocationStore
      .getState()
      .setMockPosition(
        center.lat,
        center.lng,
        queryElevation(map, center.lat, center.lng)
      );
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
          checked={mock}
          onChange={handleMockToggle}
        />
        <button
          type="button"
          onClick={startMockPick}
          disabled={!mapReady}
          className={ROW_ACTION_CLASS}
        >
          <Crosshair className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <span className="flex-1">{t('dev.mockPick')}</span>
        </button>
        <button
          type="button"
          onClick={handleSetAtMapCenter}
          disabled={!mapReady}
          className={ROW_ACTION_CLASS}
        >
          <LocateFixed className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <span className="flex-1">{t('dev.mockSetCenter')}</span>
        </button>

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
