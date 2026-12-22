import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Map as MapIcon, SquareDashed, Trash2, X } from 'lucide-react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { Notice, ReadoutRow } from '@/components/ui';
import {
  OFFLINE_MAX_AREA_TILES,
  OFFLINE_MAX_ZOOM,
  OFFLINE_MIN_ZOOM,
  offlineCacheAvailable,
  useOfflineMapStore,
  type OfflineBounds,
  type OfflineMapArea,
  type OfflineMapMode,
} from '@/lib/contracts/offlineMap';
import { getViewport } from '@/lib/map/api';
import {
  cancelActiveDownload,
  countCachedTiles,
  deleteOfflineArea,
  downloadOfflineArea,
  TileLimitError,
} from './download';
import { startRectPick } from './rectPick';
import { countTiles } from './tileMath';
import { useOfflineMapUiStore } from './store';

const MODES: OfflineMapMode[] = ['online', 'hybrid', 'offline'];

const MODE_LABEL_KEYS: Record<OfflineMapMode, MessageKey> = {
  online: 'offlineMap.mode.online',
  hybrid: 'offlineMap.mode.hybrid',
  offline: 'offlineMap.mode.offline',
};

const MODE_HINT_KEYS: Record<OfflineMapMode, MessageKey> = {
  online: 'offlineMap.mode.onlineHint',
  hybrid: 'offlineMap.mode.hybridHint',
  offline: 'offlineMap.mode.offlineHint',
};

const ZOOM_OPTIONS = Array.from(
  { length: OFFLINE_MAX_ZOOM - OFFLINE_MIN_ZOOM + 1 },
  (_, i) => OFFLINE_MIN_ZOOM + i
);

function clampZoom(value: number): number {
  return Math.min(OFFLINE_MAX_ZOOM, Math.max(OFFLINE_MIN_ZOOM, value));
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatBounds(bounds: OfflineBounds): string {
  const fmt = (v: number) => v.toFixed(4);
  return `${fmt(bounds.south)}–${fmt(bounds.north)} N, ${fmt(bounds.west)}–${fmt(bounds.east)} E`;
}

function nextAreaName(areas: OfflineMapArea[], t: (key: MessageKey, vars?: Record<string, string | number>) => string): string {
  const used = new Set(areas.map((a) => a.name));
  let n = areas.length + 1;
  while (used.has(t('offlineMap.area.defaultName', { n }))) n++;
  return t('offlineMap.area.defaultName', { n });
}

/**
 * Kategoria Ustawień „Mapa offline": tryb kafelków (online/hybryda/offline),
 * zapis bieżącego widoku lub prostokąta do Cache Storage (tylko OSM) oraz
 * lista zapisanych obszarów z usuwaniem.
 */
export function OfflineMapSettingsCategory() {
  const { t } = useI18n();
  const mode = useOfflineMapStore((s) => s.mode);
  const setMode = useOfflineMapStore((s) => s.setMode);
  const areas = useOfflineMapStore((s) => s.areas);
  const pendingBounds = useOfflineMapUiStore((s) => s.pendingBounds);
  const setPendingBounds = useOfflineMapUiStore((s) => s.setPendingBounds);
  const job = useOfflineMapUiStore((s) => s.job);
  const setJob = useOfflineMapUiStore((s) => s.setJob);

  const [minZoom, setMinZoom] = useState(() => {
    const vp = getViewport();
    return clampZoom(vp ? Math.floor(vp.zoom) - 2 : 10);
  });
  const [maxZoom, setMaxZoom] = useState(() => {
    const vp = getViewport();
    return clampZoom(vp ? Math.ceil(vp.zoom) + 1 : 15);
  });
  const [cachedTiles, setCachedTiles] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const cacheOk = offlineCacheAvailable();
  const running = job.status === 'running';

  const refreshCachedTiles = useCallback(() => {
    countCachedTiles()
      .then(setCachedTiles)
      .catch(() => setCachedTiles(null));
  }, []);

  useEffect(() => {
    refreshCachedTiles();
    // W trybie hybryda kafle zapisują się w tle po przełączeniu trybu —
    // odśwież licznik po chwili, gdy mapa zdąży je pobrać.
    const timer = window.setTimeout(refreshCachedTiles, 1500);
    return () => window.clearTimeout(timer);
  }, [refreshCachedTiles, areas.length, job.status, mode]);

  const tileEstimate = useMemo(
    () =>
      pendingBounds ? countTiles(pendingBounds, minZoom, maxZoom) : 0,
    [pendingBounds, minZoom, maxZoom]
  );
  const overLimit = tileEstimate > OFFLINE_MAX_AREA_TILES;

  const sortAreas = useMemo(
    () => [...areas].sort((a, b) => b.createdAt - a.createdAt),
    [areas]
  );

  const handleCurrentView = () => {
    const vp = getViewport();
    if (!vp) return;
    setPendingBounds({ ...vp.bounds });
    setJob({ status: 'idle' });
    setActionError(null);
  };

  const handlePickRect = () => {
    setJob({ status: 'idle' });
    setActionError(null);
    startRectPick();
  };

  const handleDownload = async () => {
    if (!pendingBounds || running || !cacheOk) return;
    if (tileEstimate <= 0 || overLimit) return;
    setActionError(null);
    setJob({ status: 'running', done: 0, total: tileEstimate });
    try {
      const area = await downloadOfflineArea({
        name: nextAreaName(areas, t),
        bounds: pendingBounds,
        minZoom,
        maxZoom,
        onProgress: (done, total) => setJob({ status: 'running', done, total }),
      });
      setPendingBounds(null);
      setJob({ status: 'done', tileCount: area.tileCount });
      refreshCachedTiles();
    } catch (err) {
      const error = err as Error;
      if (error?.name === 'AbortError') {
        setJob({ status: 'idle' });
      } else if (err instanceof TileLimitError) {
        const message = t('offlineMap.downloadError', { message: `${err.count}` });
        setJob({ status: 'error', message });
      } else {
        setJob({
          status: 'error',
          message: t('offlineMap.downloadError', {
            message: error?.message || 'error',
          }),
        });
      }
      refreshCachedTiles();
    }
  };

  const handleDelete = async (id: string) => {
    if (running) return;
    setActionError(null);
    setDeletingId(id);
    try {
      await deleteOfflineArea(id);
      refreshCachedTiles();
    } catch (err) {
      setActionError((err as Error)?.message || 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      data-settings-category="offline"
      className="divide-y divide-[var(--border-subtle)]"
    >
      <div className="space-y-2.5 pb-3">
        <div className="text-xs font-medium text-[var(--text-primary)]">
          {t('offlineMap.mode.title')}
        </div>
        <div
          role="group"
          aria-label={t('offlineMap.mode.title')}
          className="grid grid-cols-3 gap-1"
        >
          {MODES.map((id) => {
            const selected = mode === id;
            const label = t(MODE_LABEL_KEYS[id]);
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                aria-pressed={selected}
                data-offline-mode={id}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border border-transparent px-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                  selected
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-transparent text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">
          {t(MODE_HINT_KEYS[mode])}
        </p>
        {!cacheOk && (
          <Notice tone="warn">{t('offlineMap.cacheUnavailable')}</Notice>
        )}
        <ReadoutRow
          label={t('offlineMap.cachedTiles')}
          value={cachedTiles === null ? '—' : String(cachedTiles)}
        />
      </div>

      <div className="space-y-2.5 py-3">
        <div className="text-xs font-medium text-[var(--text-primary)]">
          {t('offlineMap.area.title')}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCurrentView}
            disabled={running}
            data-offline-area-current
            className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] px-2 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <MapIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{t('offlineMap.area.currentView')}</span>
          </button>
          <button
            type="button"
            onClick={handlePickRect}
            disabled={running}
            data-offline-area-rect
            className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] px-2 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SquareDashed className="h-3.5 w-3.5 shrink-0" />
            <span>{t('offlineMap.area.rectangle')}</span>
          </button>
        </div>

        {pendingBounds ? (
          <div className="space-y-1" data-offline-area-selected>
            <div className="text-[11px] font-medium text-[var(--text-primary)]">
              {t('offlineMap.area.selected')}
            </div>
            <div className="font-mono text-[10px] leading-relaxed text-[var(--text-secondary)]">
              {formatBounds(pendingBounds)}
            </div>
          </div>
        ) : (
          <Notice>{t('offlineMap.area.none')}</Notice>
        )}

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="block text-[10px] font-medium text-[var(--text-secondary)]">
              {t('offlineMap.zoom.min')}
            </span>
            <select
              data-offline-zoom-min
              value={minZoom}
              disabled={running}
              onChange={(e) => {
                const next = clampZoom(Number(e.target.value));
                setMinZoom(next);
                if (next > maxZoom) setMaxZoom(next);
              }}
              className="min-h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--border-hover)] disabled:opacity-40"
            >
              {ZOOM_OPTIONS.map((z) => (
                <option key={z} value={z}>
                  z{z}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-medium text-[var(--text-secondary)]">
              {t('offlineMap.zoom.max')}
            </span>
            <select
              data-offline-zoom-max
              value={maxZoom}
              disabled={running}
              onChange={(e) => {
                const next = clampZoom(Number(e.target.value));
                setMaxZoom(next);
                if (next < minZoom) setMinZoom(next);
              }}
              className="min-h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--border-hover)] disabled:opacity-40"
            >
              {ZOOM_OPTIONS.map((z) => (
                <option key={z} value={z}>
                  z{z}
                </option>
              ))}
            </select>
          </label>
        </div>

        {pendingBounds && (
          <div className="space-y-1.5">
            <ReadoutRow
              label={t('offlineMap.area.tilesLabel')}
              value={String(tileEstimate)}
              valueClassName={overLimit ? 'text-[var(--status-blocked)]' : undefined}
            />
            {overLimit && (
              <Notice tone="warn">
                {t('offlineMap.area.limit', { max: OFFLINE_MAX_AREA_TILES })}
              </Notice>
            )}
          </div>
        )}

        {job.status === 'running' && (
          <div className="space-y-1.5" data-offline-progress>
            <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-secondary)]">
              <span>{t('offlineMap.downloading')}</span>
              <span className="font-mono tabular-nums">
                {job.done}/{job.total}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-inset)]">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-[width]"
                style={{
                  width: `${job.total > 0 ? Math.min(100, (job.done / job.total) * 100) : 0}%`,
                }}
              />
            </div>
          </div>
        )}

        {job.status === 'done' && (
          <Notice tone="ok">
            {t('offlineMap.savedDone', { tiles: job.tileCount })}
          </Notice>
        )}
        {job.status === 'error' && (
          <Notice tone="error">{job.message}</Notice>
        )}
        {actionError && <Notice tone="error">{actionError}</Notice>}

        {running ? (
          <button
            type="button"
            onClick={() => cancelActiveDownload()}
            data-offline-cancel
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
          >
            <X className="h-4 w-4 shrink-0" />
            <span>{t('offlineMap.cancel')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleDownload}
            disabled={!pendingBounds || !cacheOk || tileEstimate <= 0 || overLimit}
            data-offline-download
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 text-xs font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>{t('offlineMap.download')}</span>
          </button>
        )}
      </div>

      <div className="space-y-2 pt-3">
        <div className="text-xs font-medium text-[var(--text-primary)]">
          {t('offlineMap.saved.title')}
        </div>
        {sortAreas.length === 0 ? (
          <Notice>{t('offlineMap.saved.empty')}</Notice>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]" data-offline-areas>
            {sortAreas.map((area) => (
              <li
                key={area.id}
                data-offline-area-id={area.id}
                className="flex items-center gap-2 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium text-[var(--text-primary)]">
                    {area.name}
                  </div>
                  <div className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                    {t('offlineMap.area.meta', {
                      min: area.minZoom,
                      max: area.maxZoom,
                      tiles: area.tileCount,
                      size: formatBytes(area.sizeBytes),
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(area.id)}
                  disabled={running || deletingId === area.id}
                  title={t('offlineMap.saved.delete')}
                  aria-label={t('offlineMap.saved.delete')}
                  data-offline-area-delete={area.id}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--border-subtle)] hover:text-[var(--status-blocked)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
