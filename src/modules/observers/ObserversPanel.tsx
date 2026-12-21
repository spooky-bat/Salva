import { useEffect, useRef, useState } from 'react';
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { formatMgrs } from '@/lib/geo/coords';
import { circleBounds } from '@/lib/geo/geometry';
import { fitBounds } from '@/lib/map/api';
import { Notice } from '@/components/ui';
import { ObserverDialog } from './ObserverDialog';
import { useObserversStore } from './store';

const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_PX = 10;
const ACTIVE_COLOR = '#67b8cc';
const INACTIVE_COLOR = '#8c8c8c';

function useLongPress(onLongPress: () => void, onClick?: () => void) {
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

/**
 * Szuflada „Obserwatorzy”: lista obserwatorów (aktywny wyróżniony),
 * „Dodaj obserwatora” (wskazanie pozycji kursorem), long press / PPM na
 * obserwatorze → zmiana nazwy lub usunięcie.
 */
export function ObserversPanel() {
  const { t } = useI18n();
  const observers = useObserversStore((s) => s.observers);
  const activeId = useObserversStore((s) => s.activeId);
  const pendingAdd = useObserversStore((s) => s.pendingAdd);
  const startAddObserver = useObserversStore((s) => s.startAddObserver);
  const setActiveObserver = useObserversStore((s) => s.setActiveObserver);
  const deleteObserver = useObserversStore((s) => s.deleteObserver);
  const renameObserver = useObserversStore((s) => s.renameObserver);
  const [dialogId, setDialogId] = useState<string | null>(null);

  const sorted = [...observers].sort((a, b) => a.seq - b.seq);
  const dialogObserver = dialogId
    ? (observers.find((o) => o.id === dialogId) ?? null)
    : null;

  const label = (observer: (typeof observers)[number]) =>
    observer.name ?? t('observers.observerLabel', { n: observer.seq });

  const handleSelect = (observer: (typeof observers)[number]) => {
    setActiveObserver(observer.id);
    // Wyśrodkowanie obserwatora pod celownikiem (środek obszaru mapy).
    const b = circleBounds({ lat: observer.lat, lon: observer.lon }, 100);
    fitBounds(
      [
        [b.west, b.south],
        [b.east, b.north],
      ],
      {
        padding: { top: 80, bottom: 80, left: 80, right: 80 },
        maxZoom: 16,
        duration: 550,
      }
    );
  };

  return (
    <div data-observers-panel>
      {sorted.length === 0 ? (
        <Notice>{t('observers.empty')}</Notice>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)]" data-observers-list>
          {sorted.map((observer) => (
            <ObserverRow
              key={observer.id}
              observerId={observer.id}
              active={observer.id === activeId}
              name={label(observer)}
              mgrs={formatMgrs(observer.lat, observer.lon, 1)}
              onSelect={() => handleSelect(observer)}
              onLongPress={() => setDialogId(observer.id)}
            />
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={startAddObserver}
        disabled={pendingAdd}
        aria-label={t('observers.add')}
        title={t('observers.add')}
        data-observers-add
        className="mt-3 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-4 w-4 shrink-0" />
        <span>{t('observers.add')}</span>
      </button>

      <p className="pt-2.5 text-[10px] leading-relaxed text-[var(--text-muted)]">
        {t('observers.longPressHint')}
      </p>

      {dialogObserver && (
        <ObserverDialog
          key={dialogObserver.id}
          ariaLabel={t('observers.observerLabel', { n: dialogObserver.seq })}
          initialName={label(dialogObserver)}
          placeholder={t('observers.nameLabel')}
          onClose={() => setDialogId(null)}
          onDelete={() => {
            deleteObserver(dialogObserver.id);
            setDialogId(null);
          }}
          onSave={(name) => {
            renameObserver(dialogObserver.id, name);
            setDialogId(null);
          }}
        />
      )}
    </div>
  );
}

function ObserverRow({
  observerId,
  active,
  name,
  mgrs,
  onSelect,
  onLongPress,
}: {
  observerId: string;
  active: boolean;
  name: string;
  mgrs: string;
  onSelect: () => void;
  onLongPress: () => void;
}) {
  const press = useLongPress(onLongPress, onSelect);
  return (
    <li
      data-observer-id={observerId}
      data-observer-active={active ? 'true' : 'false'}
      aria-current={active ? 'true' : undefined}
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
        'flex cursor-pointer select-none items-center gap-2 py-2',
        active && 'font-semibold'
      )}
    >
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 shrink-0 rounded-full"
        style={{
          backgroundColor: active ? ACTIVE_COLOR : INACTIVE_COLOR,
          opacity: active ? 1 : 0.55,
          boxShadow: active ? `0 0 0 2px ${ACTIVE_COLOR}33` : undefined,
        }}
      />
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            'truncate text-xs',
            active
              ? 'font-semibold text-[var(--text-primary)]'
              : 'font-medium text-[var(--text-primary)]'
          )}
        >
          {name}
        </div>
        <div className="truncate font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
          {mgrs}
        </div>
      </div>
    </li>
  );
}
