import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { formatMgrs } from '@/lib/geo/coords';
import { Notice } from '@/components/ui';
import { AreaDialog, DeleteGroupDialog } from './FireAreasDialog';
import {
  fireAreaGroupColor,
  useFireAreasStore,
} from './store';

const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_PX = 10;

/**
 * Long press (palec lub mysz): wywołuje akcję po 500 ms przytrzymania,
 * anuluje przy przesunięciu; zwykły klik działa normalnie.
 */
function useLongPress(
  onLongPress: () => void,
  onClick?: () => void
) {
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const longPressedRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      longPressedRef.current = false;
      startRef.current = { x: e.clientX, y: e.clientY };
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        longPressedRef.current = true;
        onLongPress();
      }, LONG_PRESS_MS);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      if (!startRef.current) return;
      if (
        Math.hypot(
          e.clientX - startRef.current.x,
          e.clientY - startRef.current.y
        ) > LONG_PRESS_MOVE_PX
      ) {
        clearTimer();
      }
    },
    onPointerUp: () => {
      clearTimer();
      startRef.current = null;
    },
    onPointerCancel: () => {
      clearTimer();
      startRef.current = null;
    },
    onPointerLeave: () => {
      clearTimer();
      startRef.current = null;
    },
    onClick: (e: ReactMouseEvent) => {
      if (longPressedRef.current) {
        longPressedRef.current = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      onClick?.();
    },
  };
}

type DialogState =
  | { kind: 'group'; group: number }
  | { kind: 'area'; areaId: string }
  | null;

/**
 * Dwukolumnowa szuflada „Obszary ostrzału”:
 * - wąska lewa kolumna: numer grupy (1, 2, 3…) + „+” dodający kolejną grupę;
 *   długie przytrzymanie numeru → modal potwierdzenia usunięcia grupy,
 * - prawa kolumna: lista obszarów wybranej grupy + „+” dodający obszar;
 *   długie przytrzymanie obszaru → modal zmiany nazwy / usunięcia.
 */
export function FireAreasPanel() {
  const { t } = useI18n();
  const groups = useFireAreasStore((s) => s.groups);
  const activeGroup = useFireAreasStore((s) => s.activeGroup);
  const areas = useFireAreasStore((s) => s.areas);
  const pendingAdd = useFireAreasStore((s) => s.pendingAdd);
  const addGroup = useFireAreasStore((s) => s.addGroup);
  const setActiveGroup = useFireAreasStore((s) => s.setActiveGroup);
  const deleteGroup = useFireAreasStore((s) => s.deleteGroup);
  const startAddArea = useFireAreasStore((s) => s.startAddArea);
  const deleteArea = useFireAreasStore((s) => s.deleteArea);
  const renameArea = useFireAreasStore((s) => s.renameArea);
  const focusArea = useFireAreasStore((s) => s.focusArea);
  const [dialog, setDialog] = useState<DialogState>(null);

  const groupAreas =
    activeGroup === null
      ? []
      : areas
          .filter((a) => a.group === activeGroup)
          .sort((a, b) => a.seq - b.seq);

  const areaLabel = (area: (typeof areas)[number]) =>
    area.name ?? t('fireAreas.areaLabel', { n: area.seq });

  const dialogArea =
    dialog?.kind === 'area'
      ? (areas.find((a) => a.id === dialog.areaId) ?? null)
      : null;

  return (
    <>
      <nav
        aria-label={t('fireAreas.groupsLabel')}
        data-fire-areas-groups
        data-drawer-first-column
        className="flex w-[56px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)] p-1.5"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)',
        }}
      >
        {groups.map((group) => (
          <GroupButton
            key={group}
            group={group}
            active={group === activeGroup}
            onSelect={() => setActiveGroup(group)}
            onLongPress={() => setDialog({ kind: 'group', group })}
            label={t('fireAreas.groupLabel', { n: group })}
          />
        ))}
        <button
          type="button"
          onClick={addGroup}
          aria-label={t('fireAreas.addGroup')}
          title={t('fireAreas.addGroup')}
          data-fire-areas-add-group
          className="flex min-h-[44px] w-full min-w-[44px] cursor-pointer items-center justify-center rounded-[6px] border border-dashed border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        >
          <Plus className="h-4 w-4" />
        </button>
      </nav>

      <div
        data-fire-areas-panel
        data-drawer-second-column
        className="min-w-0 flex-1 overflow-y-auto bg-[var(--surface-primary)] p-2.5 sm:p-3"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        }}
      >
        {groupAreas.length === 0 ? (
          <Notice>{t('fireAreas.empty')}</Notice>
        ) : (
          <ul
            className="divide-y divide-[var(--border-subtle)]"
            data-fire-areas-list
          >
            {groupAreas.map((area) => (
              <AreaRow
                key={area.id}
                areaId={area.id}
                dotColor={fireAreaGroupColor(area.group)}
                name={areaLabel(area)}
                mgrs={formatMgrs(area.lat, area.lon, 1)}
                radiusM={area.radiusM}
                onSelect={() => focusArea(area.id)}
                onLongPress={() =>
                  setDialog({ kind: 'area', areaId: area.id })
                }
              />
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={startAddArea}
          disabled={pendingAdd || activeGroup === null}
          aria-label={t('fireAreas.addArea')}
          title={t('fireAreas.addArea')}
          data-fire-areas-add-area
          className="mt-3 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>{t('fireAreas.addArea')}</span>
        </button>

        <p className="pt-2.5 text-[10px] leading-relaxed text-[var(--text-muted)]">
          {t('fireAreas.longPressHint')}
        </p>
      </div>

      {dialog?.kind === 'group' && (
        <DeleteGroupDialog
          group={dialog.group}
          onClose={() => setDialog(null)}
          onConfirm={() => {
            deleteGroup(dialog.group);
            setDialog(null);
          }}
        />
      )}

      {dialog?.kind === 'area' && dialogArea && (
        <AreaDialog
          key={dialogArea.id}
          seq={dialogArea.seq}
          initialName={areaLabel(dialogArea)}
          onClose={() => setDialog(null)}
          onDelete={() => {
            deleteArea(dialogArea.id);
            setDialog(null);
          }}
          onSave={(name) => {
            renameArea(dialogArea.id, name);
            setDialog(null);
          }}
        />
      )}
    </>
  );
}

function GroupButton({
  group,
  active,
  label,
  onSelect,
  onLongPress,
}: {
  group: number;
  active: boolean;
  label: string;
  onSelect: () => void;
  onLongPress: () => void;
}) {
  const press = useLongPress(onLongPress, onSelect);
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      aria-label={label}
      data-fire-areas-group={group}
      onPointerDown={press.onPointerDown}
      onPointerMove={press.onPointerMove}
      onPointerUp={press.onPointerUp}
      onPointerCancel={press.onPointerCancel}
      onPointerLeave={press.onPointerLeave}
      onClick={press.onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onLongPress();
      }}
      className={cn(
        'flex min-h-[44px] w-full cursor-pointer select-none items-center justify-center rounded-[6px] font-mono text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
        active
          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
      )}
      style={
        active
          ? undefined
          : { boxShadow: `inset 2px 0 0 ${fireAreaGroupColor(group)}` }
      }
    >
      {group}
    </button>
  );
}

function AreaRow({
  areaId,
  dotColor,
  name,
  mgrs,
  radiusM,
  onSelect,
  onLongPress,
}: {
  areaId: string;
  dotColor: string;
  name: string;
  mgrs: string;
  radiusM: number;
  onSelect: () => void;
  onLongPress: () => void;
}) {
  const press = useLongPress(onLongPress, onSelect);
  return (
    <li
      data-fire-area-id={areaId}
      onPointerDown={press.onPointerDown}
      onPointerMove={press.onPointerMove}
      onPointerUp={press.onPointerUp}
      onPointerCancel={press.onPointerCancel}
      onPointerLeave={press.onPointerLeave}
      onClick={press.onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onLongPress();
      }}
      className="flex cursor-pointer select-none items-center gap-2 py-2"
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: dotColor }}
      />
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium text-[var(--text-primary)]">
          {name}
        </div>
        <div className="truncate font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
          {mgrs}
        </div>
      </div>
      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
        {radiusM} m
      </span>
    </li>
  );
}
