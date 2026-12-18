import { Crosshair, Flame, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import { useShellStore } from '@/lib/contracts/shell';
import { useLocationStore } from '@/lib/contracts/location';
import { distanceM } from '@/lib/geo/geometry';
import { confirmActivePick, useMapRuntime } from '@/lib/map/runtime';
import { useBallisticStore } from './store';
import {
  classifyRange,
  getFireSupportProfile,
} from './fireSupport';

/**
 * Przyciski trybu Ostrzał na mapie (prawy górny róg obszaru mapy):
 * X „Wyjdź z trybu ostrzału” oraz prostokątne „Oznacz” i „Ognia”.
 * Widoczne przez cały czas trwania trybu (niezależnie od szuflady).
 */
export function BallisticMapControls() {
  const { t } = useI18n();
  const active = useFireModeStore((s) => s.active);
  const mapReady = useMapRuntime((s) => s.ready);
  const canMark = useMapRuntime(
    (s) => s.activePickId === 'ballistic' && s.activePickMode === 'center'
  );
  const target = useBallisticStore((s) => s.target);
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const position = useLocationStore((s) => s.position);

  if (!active) return null;

  const profile = getFireSupportProfile(fireSupport);
  const targetDistanceM =
    target && position ? distanceM(position, target) : null;
  const rangeStatus =
    targetDistanceM !== null
      ? classifyRange(profile, targetDistanceM)
      : null;
  const canFire = Boolean(
    target && position && rangeStatus === 'in-range'
  );

  const handleExit = () => {
    useFireModeStore.getState().exit();
    if (useShellStore.getState().drawerModuleId === 'ballistic') {
      useShellStore.getState().closeDrawer();
    }
  };

  const handleMark = () => {
    confirmActivePick();
  };

  const handleFire = () => {
    useBallisticStore.getState().fire();
  };

  return (
    <div
      data-ballistic-map-controls
      className="pointer-events-auto absolute right-3 z-30 flex flex-col items-end gap-2"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
    >
      <button
        type="button"
        onClick={handleExit}
        title={t('ballistic.modeExit')}
        aria-label={t('ballistic.modeExit')}
        data-ballistic-exit
        className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 px-3 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-popover)] backdrop-blur transition-colors hover:border-[var(--border-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
      >
        <X className="h-4 w-4 shrink-0 text-[var(--status-blocked)]" />
        {t('ballistic.modeExit')}
      </button>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleMark}
          disabled={!mapReady || !canMark}
          title={t('ballistic.targetPick')}
          aria-label={t('ballistic.targetPick')}
          data-ballistic-mark
          className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 px-4 text-[13px] font-semibold text-[var(--text-primary)] shadow-[var(--shadow-popover)] backdrop-blur transition-colors hover:border-[var(--border-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Crosshair className="h-4 w-4 shrink-0" />
          {t('ballistic.mapMark')}
        </button>

        <button
          type="button"
          onClick={handleFire}
          disabled={!canFire}
          title={t('ballistic.fire')}
          aria-label={t('ballistic.fire')}
          data-ballistic-fire
          className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 text-[13px] font-semibold text-[var(--accent-primary-fg)] shadow-[var(--shadow-popover)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--surface-elevated)]/95 disabled:text-[var(--text-muted)]"
        >
          <Flame className="h-4 w-4 shrink-0" />
          {t('ballistic.mapFire')}
        </button>
      </div>
    </div>
  );
}
