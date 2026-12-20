import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';

const TILE_NUMBERS = ['1', '2', '3', '4'] as const;
const AUX_NUMBERS = ['1', '2', '3', '4'] as const;

/**
 * Wymiary menu v2 (px): płaskie prostokątne kafelki 2×2 wokół krzyża mapy
 * (szczelina między kafelkami wypada w środku mapy) + pionowa kolumna małych
 * kwadratów pomocniczych po prawej. Szerokość kafelków jest elastyczna
 * (grid 1fr), wysokość stała 72 px — zawsze prostokąty, nie kwadraty.
 */
const TILE_H = 72;
const AUX_SIZE = 44;
const GAP = 16;
const MAX_W = 320;
const RIGHT_RAIL_OFFSET = (AUX_SIZE + GAP) / 2;

type Selection = { kind: 'tile' | 'aux'; id: string } | null;

/**
 * Eksperymentalne menu kontekstowe v2 — płaskie, niezaokrąglone elementy:
 * siatka 2×2 prostokątnych kafelków z numerami + pionowa kolumna małych
 * kwadratów pomocniczych po prawej. Zawsze pojawia się przy krzyżu w środku
 * mapy (nie w punkcie kliknięcia). Na razie mockup (numery zamiast akcji),
 * podpięte pod ten sam kontrakt co menu pierścieniowe v1.
 */
export function FlatContextMenu({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<Selection>(null);
  const [picked, setPicked] = useState<string | null>(null);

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
        className="absolute inset-0 bg-transparent"
      />

      {/* Środek siatki = środek mapy (krzyż); kolumna pomocnicza po prawej. */}
      <div
        className="absolute left-1/2 top-1/2 flex items-center"
        style={{
          width: `min(${MAX_W}px, calc(100% - 72px))`,
          gap: `${GAP}px`,
          transform: `translate(calc(-50% + ${RIGHT_RAIL_OFFSET}px), -50%)`,
        }}
      >
        <div
          className="grid min-w-0 flex-1"
          style={{
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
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
                style={{ height: `${TILE_H}px` }}
              >
                {id}
              </button>
            );
          })}
        </div>

        <div
          className="flex shrink-0 flex-col"
          style={{ gap: `${GAP}px`, width: `${AUX_SIZE}px` }}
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
