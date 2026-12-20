import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import type { ContextMenuTarget } from '@/lib/contracts/contextMenu';

const TILE_NUMBERS = ['1', '2', '3', '4'] as const;
const AUX_NUMBERS = ['1', '2', '3', '4'] as const;

/** Wymiary menu v2 (px) — płaskie kafelki 2×2 + pionowa kolumna małych kwadratów. */
const TILE_W = 104;
const TILE_H = 96;
const AUX_SIZE = 44;
const GAP = 8;
const MENU_W = TILE_W * 2 + GAP + GAP + AUX_SIZE;
const MENU_H = TILE_H * 2 + GAP;

type Selection = { kind: 'tile' | 'aux'; id: string } | null;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(Math.max(min, max), value));
}

/**
 * Eksperymentalne menu kontekstowe v2 — płaskie, niezaokrąglone elementy:
 * siatka 2×2 dużych kafelków z numerami + pionowa kolumna małych kwadratów
 * pomocniczych po prawej. Na razie mockup (numery zamiast akcji), podpięte
 * pod ten sam kontrakt co menu pierścieniowe v1.
 */
export function FlatContextMenu({
  target,
  onClose,
}: {
  target: ContextMenuTarget;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [selected, setSelected] = useState<Selection>(null);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!picked) return;
    const timer = window.setTimeout(() => setPicked(null), 1800);
    return () => window.clearTimeout(timer);
  }, [picked]);

  const w = Math.max(320, size.w);
  const h = Math.max(260, size.h);
  const cx = clamp(target.x, MENU_W / 2 + 8, w - MENU_W / 2 - 8);
  const cy = clamp(target.y, MENU_H / 2 + 8, h - MENU_H / 2 - 8);

  const pick = (kind: 'tile' | 'aux', id: string) => {
    if (selected?.kind === kind && selected.id === id) {
      setSelected(null);
      setPicked(null);
      return;
    }
    setSelected({ kind, id });
    setPicked(kind === 'tile' ? id : `${t('dev.radial.aux')} ${id}`);
  };

  const itemClass = (active: boolean) =>
    `flex cursor-pointer items-center justify-center rounded-none border font-mono transition-colors focus-visible:outline-none ${
      active
        ? 'border-[var(--status-clear)] bg-[var(--surface-hover)] text-[var(--status-clear)]'
        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:border-[var(--status-clear)] hover:text-[var(--status-clear)]'
    }`;

  return (
    <div
      ref={rootRef}
      role="menu"
      aria-label={t('dev.radial.ariaLabel')}
      data-flat-context-menu
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="pointer-events-auto absolute inset-0 z-[35] select-none touch-none"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--canvas-bg)]/35"
      />

      <div
        className="absolute z-10 flex items-start"
        style={{
          left: `${cx}px`,
          top: `${cy}px`,
          width: `${MENU_W}px`,
          transform: 'translate(-50%, -50%)',
          gap: `${GAP}px`,
        }}
      >
        <div
          className="grid shrink-0"
          style={{
            gridTemplateColumns: `repeat(2, ${TILE_W}px)`,
            gap: `${GAP}px`,
          }}
        >
          {TILE_NUMBERS.map((id) => {
            const active = selected?.kind === 'tile' && selected.id === id;
            return (
              <button
                key={`tile-${id}`}
                type="button"
                role="menuitem"
                data-flat-context-menu-item="tile"
                aria-pressed={active}
                aria-label={`${t('dev.radial.tile')} ${id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  pick('tile', id);
                }}
                className={`${itemClass(active)} text-2xl font-semibold tabular-nums`}
                style={{ width: `${TILE_W}px`, height: `${TILE_H}px` }}
              >
                {id}
              </button>
            );
          })}
        </div>

        <div
          className="flex shrink-0 flex-col"
          style={{ gap: `${GAP}px` }}
          data-flat-context-menu-aux
        >
          {AUX_NUMBERS.map((id) => {
            const active = selected?.kind === 'aux' && selected.id === id;
            return (
              <button
                key={`aux-${id}`}
                type="button"
                role="menuitem"
                data-flat-context-menu-item="aux"
                aria-pressed={active}
                aria-label={`${t('dev.radial.aux')} ${id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  pick('aux', id);
                }}
                className={`${itemClass(active)} text-sm font-semibold tabular-nums`}
                style={{ width: `${AUX_SIZE}px`, height: `${AUX_SIZE}px` }}
              >
                {id}
              </button>
            );
          })}
        </div>
      </div>

      {picked && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-none border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-2 font-mono text-[11px] text-[var(--text-primary)]"
        >
          {t('dev.radial.picked', { picked })}
        </div>
      )}
    </div>
  );
}
