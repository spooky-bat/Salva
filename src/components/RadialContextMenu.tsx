import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Compass,
  Crosshair,
  Eye,
  Layers,
  MapPin,
  PenTool,
  Radio,
  Shapes,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  useContextMenuStore,
  type ContextMenuTarget,
} from '@/lib/contracts/contextMenu';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { FlatContextMenu } from './FlatContextMenu';

type NodeIconName =
  | 'pin'
  | 'eye'
  | 'crosshair'
  | 'pen'
  | 'shapes'
  | 'layers'
  | 'compass'
  | 'radio';

interface RadialOption {
  id: string;
  code: string;
  icon: NodeIconName;
}

interface RadialCategory {
  id: string;
  code: string;
  /** Kolor kategorii dobrany pod ciemny motyw (jak w Horyzoncie). */
  color: string;
  icon: NodeIconName;
  options: RadialOption[];
}

interface PositionedNode {
  x: number;
  y: number;
  angle: number;
}

function makeOptions(prefix: string, icons: NodeIconName[]): RadialOption[] {
  return icons.map((icon, index) => {
    const code = `${prefix}.${index + 1}`;
    return { id: code, code, icon };
  });
}

/** 6 kategorii × 4 opcje — sloty W1/W2 menu kontekstowego. */
const RADIAL_CATEGORIES: RadialCategory[] = [
  {
    id: 'cat-1',
    code: '1',
    color: '#67b8cc',
    icon: 'crosshair',
    options: makeOptions('1', ['crosshair', 'eye', 'compass', 'pin']),
  },
  {
    id: 'cat-2',
    code: '2',
    color: '#3fb950',
    icon: 'pen',
    options: makeOptions('2', ['pen', 'shapes', 'layers', 'pin']),
  },
  {
    id: 'cat-3',
    code: '3',
    color: '#fbbf24',
    icon: 'pin',
    options: makeOptions('3', ['pin', 'eye', 'compass', 'layers']),
  },
  {
    id: 'cat-4',
    code: '4',
    color: '#f87171',
    icon: 'eye',
    options: makeOptions('4', ['eye', 'crosshair', 'radio', 'compass']),
  },
  {
    id: 'cat-5',
    code: '5',
    color: '#a5b4fc',
    icon: 'layers',
    options: makeOptions('5', ['layers', 'shapes', 'pen', 'pin']),
  },
  {
    id: 'cat-6',
    code: '6',
    color: '#b8b8b8',
    icon: 'radio',
    options: makeOptions('6', ['radio', 'compass', 'crosshair', 'eye']),
  },
];

function renderNodeIcon(
  icon: NodeIconName,
  className = 'h-4 w-4 shrink-0'
): ReactNode {
  switch (icon) {
    case 'pin':
      return <MapPin className={className} />;
    case 'eye':
      return <Eye className={className} />;
    case 'crosshair':
      return <Crosshair className={className} />;
    case 'pen':
      return <PenTool className={className} />;
    case 'shapes':
      return <Shapes className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'radio':
      return <Radio className={className} />;
  }
}

/** Wycinek pierścienia (łuk kołowy) między promieniami startRad..endRad. */
function buildSectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startRad: number,
  endRad: number
): string {
  const x1 = cx + outerR * Math.cos(startRad);
  const y1 = cy + outerR * Math.sin(startRad);
  const x2 = cx + outerR * Math.cos(endRad);
  const y2 = cy + outerR * Math.sin(endRad);
  const x3 = cx + innerR * Math.cos(endRad);
  const y3 = cy + innerR * Math.sin(endRad);
  const x4 = cx + innerR * Math.cos(startRad);
  const y4 = cy + innerR * Math.sin(startRad);
  const largeArc = endRad - startRad > Math.PI ? 1 : 0;

  return [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    `L ${x3.toFixed(1)} ${y3.toFixed(1)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${x4.toFixed(1)} ${y4.toFixed(1)}`,
    'Z',
  ].join(' ');
}

interface RadialContextMenuProps {
  target: ContextMenuTarget;
  showDevIndices: boolean;
  onClose: () => void;
}

/**
 * Dwupierścieniowe menu kontekstowe w kształcie wycinków koła (sector):
 * pierścień 1 — kategorie (W1), pierścień 2 — opcje wybranej kategorii (W2).
 * Otwierane prawym przyciskiem na mapie/obiekcie lub z podglądu deweloperskiego.
 * Wzorowane na mobilnym menu pierścieniowym Horyzontu (tylko tryb wycinków).
 */
function RadialContextMenu({
  target,
  showDevIndices,
  onClose,
}: RadialContextMenuProps) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [activeCatId, setActiveCatId] = useState<string | null>(null);
  const [activeOptId, setActiveOptId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  // Menu jest pozycjonowane względem obszaru mapy (rodzica), nie całego okna.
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

  const layout = useMemo(() => {
    const w = Math.max(320, size.w);
    const h = Math.max(260, size.h);
    const compact = h < 460 || w < 520;
    const ring1Radius = compact ? 64 : 78;
    const ring2Radius = compact ? 118 : 142;
    // Obszar mapy nie zawiera już lewego paska (jest osobną kolumną układu).
    const railW = 0;

    // Menu pojawia się przy kliknięciu, dociągnięte do krawędzi ekranu.
    const padX = ring2Radius + 28;
    const padTop = ring2Radius + 56;
    const padBottom = ring2Radius + 28;
    const cx = Math.max(
      railW + padX,
      Math.min(w - padX, target.x)
    );
    const cy = Math.max(padTop, Math.min(h - padBottom, target.y));

    const ring1Positions = new Map<string, PositionedNode>();
    const count = RADIAL_CATEGORIES.length;
    const step = (Math.PI * 2) / count;
    const startAngle = -Math.PI / 2;

    RADIAL_CATEGORIES.forEach((cat, idx) => {
      const angle = startAngle + idx * step;
      ring1Positions.set(cat.id, {
        x: cx + ring1Radius * Math.cos(angle),
        y: cy + ring1Radius * Math.sin(angle),
        angle,
      });
    });

    const ring2Positions = new Map<string, PositionedNode>();
    const selectedCat =
      RADIAL_CATEGORIES.find((c) => c.id === activeCatId) ?? null;
    if (selectedCat) {
      const parentPos = ring1Positions.get(selectedCat.id);
      const baseAngle = parentPos ? parentPos.angle : -Math.PI / 2;
      const optCount = selectedCat.options.length;
      const fanSpread = Math.min(Math.PI * 0.72, Math.max(0.7, optCount * 0.36));

      selectedCat.options.forEach((opt, idx) => {
        const offsetRatio =
          optCount === 1 ? 0 : idx / (optCount - 1) - 0.5;
        const angle = baseAngle + offsetRatio * fanSpread;
        const rawX = cx + ring2Radius * Math.cos(angle);
        const rawY = cy + ring2Radius * Math.sin(angle);
        ring2Positions.set(opt.id, {
          x: Math.max(railW + 26, Math.min(w - 26, rawX)),
          y: Math.max(48, Math.min(h - 26, rawY)),
          angle,
        });
      });
    }

    return {
      cx,
      cy,
      ring1Radius,
      ring1Positions,
      ring2Positions,
      selectedCat,
    };
  }, [size, target, activeCatId]);

  const { cx, cy, ring1Radius, ring1Positions, ring2Positions, selectedCat } =
    layout;

  const activeOpt =
    selectedCat?.options.find((o) => o.id === activeOptId) ?? null;

  const ring1StepAngle = (Math.PI * 2) / RADIAL_CATEGORIES.length;
  const ring2OptionCount = selectedCat ? selectedCat.options.length : 0;
  const ring2FanSpread = Math.min(
    Math.PI * 0.72,
    Math.max(0.7, ring2OptionCount * 0.36)
  );
  const ring2SectorHalfStep =
    ring2OptionCount > 1
      ? Math.min(0.24, (ring2FanSpread / (ring2OptionCount - 1)) * 0.43)
      : 0.24;

  const catLabel = (cat: RadialCategory) =>
    `${t('dev.radial.category')} ${cat.code}`;
  const optLabel = (opt: RadialOption) =>
    `${t('dev.radial.option')} ${opt.code}`;

  const handlePickOption = (opt: RadialOption) => {
    setActiveOptId(opt.id);
    setPicked(`${opt.code} · ${optLabel(opt)}`);
  };

  const coordsHint =
    typeof target.lat === 'number' && typeof target.lon === 'number'
      ? ` · ${target.lat.toFixed(4)}, ${target.lon.toFixed(4)}`
      : '';

  return (
    <div
      ref={rootRef}
      role="menu"
      aria-label={t('dev.radial.ariaLabel')}
      data-radial-context-menu
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="pointer-events-auto absolute inset-0 z-[35] select-none touch-none"
    >
      {/* Przyciemnienie tła — kliknięcie poza menu zamyka */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--canvas-bg)]/35"
      />

      {/* Górny pasek: aktywna ścieżka kategorii → opcji */}
      <div className="pointer-events-none absolute left-1/2 top-2.5 z-30 flex max-w-[calc(100%-24px)] -translate-x-1/2 flex-col items-center gap-1.5">
        <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs shadow-[var(--shadow-popover)]">
          {selectedCat ? (
            <>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: selectedCat.color }}
              />
              {renderNodeIcon(
                selectedCat.icon,
                'h-3.5 w-3.5 shrink-0 text-[var(--text-primary)]'
              )}
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {selectedCat.code}
              </span>
              <span className="truncate text-[var(--text-secondary)]">
                {catLabel(selectedCat)}
              </span>
              {activeOpt && (
                <>
                  <span className="font-mono text-[var(--text-subtle)]">→</span>
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {activeOpt.code}
                  </span>
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {optLabel(activeOpt)}
                  </span>
                </>
              )}
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              <span className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                {t('dev.radial.idleHint')}
                {coordsHint}
              </span>
            </>
          )}
        </div>
      </div>

      {/* SVG: wycinki obu pierścieni i podświetlenie ścieżki */}
      <svg
        className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible"
        aria-hidden="true"
      >
        {RADIAL_CATEGORIES.map((cat) => {
          const pos = ring1Positions.get(cat.id);
          if (!pos) return null;
          const active = selectedCat?.id === cat.id;
          const dimmed = Boolean(selectedCat && !active);
          const halfStep = ring1StepAngle * 0.44;
          const d = buildSectorPath(
            cx,
            cy,
            ring1Radius - 21,
            ring1Radius + 21,
            pos.angle - halfStep,
            pos.angle + halfStep
          );
          return (
            <g key={`sec-${cat.id}`} opacity={dimmed ? 0.56 : 1}>
              {active && (
                <path
                  d={d}
                  fill="none"
                  stroke={cat.color}
                  strokeWidth={8}
                  strokeOpacity={0.22}
                  strokeLinejoin="round"
                />
              )}
              <path
                d={d}
                fill="var(--surface-elevated)"
                fillOpacity={0.94}
                stroke="none"
              />
              <path
                d={d}
                fill={active ? cat.color : 'none'}
                fillOpacity={active ? 0.2 : 0}
                stroke={active ? cat.color : 'var(--border-subtle)'}
                strokeWidth={active ? 2 : 1.25}
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {selectedCat &&
          selectedCat.options.map((opt) => {
            const pos = ring2Positions.get(opt.id);
            if (!pos) return null;
            const active = activeOptId === opt.id;
            const optAngle = Math.atan2(pos.y - cy, pos.x - cx);
            const optDist = Math.hypot(pos.x - cx, pos.y - cy);
            const d = buildSectorPath(
              cx,
              cy,
              Math.max(ring1Radius + 24, optDist - 21),
              optDist + 21,
              optAngle - ring2SectorHalfStep,
              optAngle + ring2SectorHalfStep
            );
            return (
              <g key={`sec2-${opt.id}`}>
                {active && (
                  <path
                    d={d}
                    fill="none"
                    stroke={selectedCat.color}
                    strokeWidth={8}
                    strokeOpacity={0.24}
                    strokeLinejoin="round"
                  />
                )}
                <path
                  d={d}
                  fill="var(--surface-elevated)"
                  fillOpacity={0.95}
                  stroke="none"
                />
                <path
                  d={d}
                  fill={active ? selectedCat.color : 'none'}
                  fillOpacity={active ? 0.22 : 0}
                  stroke={active ? selectedCat.color : 'var(--border-subtle)'}
                  strokeWidth={active ? 2 : 1.25}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}
      </svg>

      {/* Środek: zamknięcie menu */}
      <button
        type="button"
        onClick={onClose}
        title={t('common.close')}
        aria-label={t('common.close')}
        style={{
          left: `${cx}px`,
          top: `${cy}px`,
          boxShadow: selectedCat
            ? `0 0 14px 1px ${selectedCat.color}`
            : '0 0 0 3px var(--border-ring), var(--shadow-popover)',
          borderColor: selectedCat ? selectedCat.color : undefined,
        }}
        className="absolute z-[14] flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-popover)] focus-visible:outline-none"
      >
        <X className="h-4 w-4" />
      </button>

      {/* Pierścień 1: kategorie (W1·x) */}
      {RADIAL_CATEGORIES.map((cat) => {
        const pos = ring1Positions.get(cat.id);
        if (!pos) return null;
        const isSelected = activeCatId === cat.id;
        const isDimmed = Boolean(activeCatId && !isSelected);
        return (
          <button
            key={cat.id}
            type="button"
            role="menuitem"
            data-radial-slot={`W1·${cat.code}`}
            aria-expanded={isSelected}
            aria-label={`${cat.code} · ${catLabel(cat)}`}
            onMouseEnter={() => {
              setActiveCatId(cat.id);
              setActiveOptId(null);
            }}
            onFocus={() => {
              setActiveCatId(cat.id);
              setActiveOptId(null);
            }}
            onClick={(e) => {
              e.stopPropagation();
              setActiveCatId(cat.id);
              setActiveOptId(null);
            }}
            style={{
              left: `${pos.x}px`,
              top: `${pos.y}px`,
              opacity: isDimmed ? 0.58 : 1,
            }}
            className="absolute z-[14] flex h-11 min-h-[44px] w-11 min-w-[44px] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center gap-0.5 border-0 bg-transparent shadow-none transition-opacity focus-visible:outline-none"
          >
            <span
              className="flex items-center justify-center"
              style={{
                color: isSelected ? cat.color : 'var(--text-primary)',
              }}
            >
              {renderNodeIcon(cat.icon, 'h-4 w-4')}
            </span>
            <span
              className={`font-mono text-[9px] font-semibold leading-none tabular-nums ${
                isSelected
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {cat.code}
            </span>
            {showDevIndices && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 -top-2 rounded-[4px] bg-[var(--accent-primary)] px-1 py-px font-mono text-[8px] leading-tight tabular-nums text-[var(--accent-primary-fg)] shadow-sm"
              >
                W1·{cat.code}
              </span>
            )}
          </button>
        );
      })}

      {/* Pierścień 2: opcje wybranej kategorii (W2·x.y) */}
      {selectedCat &&
        selectedCat.options.map((opt) => {
          const pos2 = ring2Positions.get(opt.id);
          if (!pos2) return null;
          const isOptActive = activeOptId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="menuitem"
              data-radial-slot={`W2·${opt.code}`}
              aria-label={`${opt.code} · ${optLabel(opt)}`}
              onMouseEnter={() => setActiveOptId(opt.id)}
              onFocus={() => setActiveOptId(opt.id)}
              onClick={(e) => {
                e.stopPropagation();
                handlePickOption(opt);
              }}
              style={{
                left: `${pos2.x}px`,
                top: `${pos2.y}px`,
              }}
              className="salva-fade-in absolute z-[15] flex h-11 min-h-[44px] w-11 min-w-[44px] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center gap-0.5 border-0 bg-transparent shadow-none transition-opacity focus-visible:outline-none"
            >
              <span
                className="flex items-center justify-center"
                style={{
                  color: isOptActive
                    ? selectedCat.color
                    : 'var(--text-primary)',
                }}
              >
                {renderNodeIcon(opt.icon, 'h-3.5 w-3.5')}
              </span>
              <span className="font-mono text-[9px] font-semibold leading-none tabular-nums text-[var(--text-primary)]">
                {opt.code}
              </span>
              {showDevIndices && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -top-2 rounded-[4px] border border-[var(--border-strong)] bg-[var(--surface-primary)] px-1 py-px font-mono text-[8px] leading-tight tabular-nums text-[var(--text-primary)] shadow-sm"
                >
                  W2·{opt.code}
                </span>
              )}
            </button>
          );
        })}

      {picked && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)]/95 px-3 py-2 font-mono text-[11px] text-[var(--text-primary)] shadow-[var(--shadow-popover)] backdrop-blur-md"
        >
          {t('dev.radial.picked', { picked })}
        </div>
      )}
    </div>
  );
}

/** Host menu kontekstowego renderowany w shellu (nad szufladą, pod paskiem). */
export function RadialContextMenuHost() {
  const target = useContextMenuStore((s) => s.target);
  const close = useContextMenuStore((s) => s.close);
  const showMenuSlots = useDevPrefsStore((s) => s.showMenuSlots);
  const contextMenuVersion = useDevPrefsStore((s) => s.contextMenuVersion);

  if (!target) return null;

  if (contextMenuVersion === 'v2') {
    return (
      <FlatContextMenu
        key={`v2-${target.x}-${target.y}-${target.forceIndices ? 'dev' : 'ptr'}`}
        target={target}
        onClose={close}
      />
    );
  }

  return (
    <RadialContextMenu
      key={`${target.x}-${target.y}-${target.forceIndices ? 'dev' : 'ptr'}`}
      target={target}
      showDevIndices={showMenuSlots || Boolean(target.forceIndices)}
      onClose={close}
    />
  );
}
