import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { RadialMenuShape } from '@/lib/contracts/dev';
import {
  RADIAL_CATEGORIES,
  RADIAL_SHAPE_OPTIONS,
  buildHexagonPoints,
  buildSectorPath,
  renderNodeIcon,
  type RadialCategory,
  type RadialOption,
} from './radialData';

interface PositionedNode {
  x: number;
  y: number;
  angle: number;
}

interface RadialMenuPreviewProps {
  shape: RadialMenuShape;
  onSelectShape: (shape: RadialMenuShape) => void;
  onClose: () => void;
}

function useViewportSize() {
  const [size, setSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 800,
    h: typeof window !== 'undefined' ? window.innerHeight : 600,
  }));
  useEffect(() => {
    const onResize = () =>
      setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}

/**
 * Podgląd deweloperski dwupierścieniowego menu kontekstowego (slotów W1/W2).
 * Kształty: koła, heksagon, wycinki koła (sector). Tylko podgląd — nie wykonuje
 * akcji na mapie. Wzorowany na mobilnym menu pierścieniowym Horyzontu.
 */
export function RadialMenuPreview({
  shape,
  onSelectShape,
  onClose,
}: RadialMenuPreviewProps) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const size = useViewportSize();
  const [activeCatId, setActiveCatId] = useState<string | null>(null);
  const [activeOptId, setActiveOptId] = useState<string | null>(null);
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

  const layout = useMemo(() => {
    const w = Math.max(320, size.w);
    const h = Math.max(260, size.h);
    const compact = h < 460 || w < 520;
    const ring1Radius = compact ? 64 : 78;
    const ring2Radius = compact ? 118 : 142;
    const railW = 54;

    const cx = Math.max(
      railW + ring2Radius + 26,
      Math.min(w - ring2Radius - 26, railW + (w - railW) / 2)
    );
    const cy = Math.max(
      ring2Radius + 48,
      Math.min(h - ring2Radius - 24, h / 2)
    );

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
      w,
      h,
      cx,
      cy,
      ring1Radius,
      ring2Radius,
      ring1Positions,
      ring2Positions,
      selectedCat,
    };
  }, [size, activeCatId]);

  const {
    cx,
    cy,
    ring1Radius,
    ring2Radius,
    ring1Positions,
    ring2Positions,
    selectedCat,
  } = layout;

  const activeOpt =
    selectedCat?.options.find((o) => o.id === activeOptId) ?? null;
  const activeRing1Pos = selectedCat
    ? ring1Positions.get(selectedCat.id)
    : null;
  const activeRing2Pos = activeOpt ? ring2Positions.get(activeOpt.id) : null;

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

  const handleSelectCategory = (catId: string) => {
    setActiveCatId(catId);
    setActiveOptId(null);
  };

  const handlePickOption = (opt: RadialOption) => {
    setActiveOptId(opt.id);
    setPicked(`${opt.code} · ${optLabel(opt)}`);
  };

  return (
    <div
      ref={rootRef}
      role="menu"
      aria-label={t('dev.radial.ariaLabel')}
      data-dev-radial-preview={shape}
      className="pointer-events-auto fixed inset-0 z-[35] select-none touch-none"
    >
      {/* Przyciemnienie tła — kliknięcie poza menu zamyka podgląd */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--canvas-bg)]/40"
      />

      {/* Górny pasek: aktywna ścieżka + przełącznik kształtu (deweloperski) */}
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
              </span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 px-1.5 py-0.5 font-mono text-[10px]">
          <span className="px-1 text-[var(--text-muted)]">
            {t('dev.radialShapeLabel')}:
          </span>
          {RADIAL_SHAPE_OPTIONS.map(({ shape: s, labelKey }) => (
            <button
              key={s}
              type="button"
              onClick={() => onSelectShape(s)}
              aria-pressed={shape === s}
              className={`cursor-pointer rounded-[4px] px-1.5 py-0.5 transition-colors ${
                shape === s
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(labelKey)}
            </button>
          ))}
        </div>
      </div>

      {/* SVG: promienie, wycinki, heksagony i podświetlenie ścieżki */}
      <svg
        className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible"
        aria-hidden="true"
      >
        {shape !== 'sector' && (
          <>
            <circle
              cx={cx}
              cy={cy}
              r={ring1Radius}
              fill="none"
              stroke="var(--border-subtle)"
              strokeDasharray="3 4"
              strokeWidth={1}
            />
            {selectedCat && (
              <circle
                cx={cx}
                cy={cy}
                r={ring2Radius}
                fill="none"
                stroke={selectedCat.color}
                strokeOpacity={0.32}
                strokeDasharray="3 4"
                strokeWidth={1}
              />
            )}
          </>
        )}

        {shape === 'sector' &&
          RADIAL_CATEGORIES.map((cat) => {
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

        {shape === 'sector' &&
          selectedCat &&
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

        {shape === 'hexagon' &&
          RADIAL_CATEGORIES.map((cat) => {
            const pos = ring1Positions.get(cat.id);
            if (!pos) return null;
            const active = selectedCat?.id === cat.id;
            const dimmed = Boolean(selectedCat && !active);
            const points = buildHexagonPoints(pos.x, pos.y, active ? 25 : 23);
            return (
              <g key={`hex-${cat.id}`} opacity={dimmed ? 0.52 : 1}>
                {active && (
                  <polygon
                    points={points}
                    fill="none"
                    stroke={cat.color}
                    strokeWidth={7}
                    strokeOpacity={0.24}
                    strokeLinejoin="round"
                  />
                )}
                <polygon
                  points={points}
                  fill="var(--surface-elevated)"
                  fillOpacity={0.96}
                  stroke={active ? cat.color : 'var(--border-subtle)'}
                  strokeWidth={active ? 2 : 1.5}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

        {shape === 'hexagon' &&
          selectedCat &&
          selectedCat.options.map((opt) => {
            const pos = ring2Positions.get(opt.id);
            if (!pos) return null;
            const active = activeOptId === opt.id;
            const points = buildHexagonPoints(pos.x, pos.y, active ? 25 : 23);
            return (
              <g key={`hex2-${opt.id}`}>
                {active && (
                  <polygon
                    points={points}
                    fill="none"
                    stroke={selectedCat.color}
                    strokeWidth={7}
                    strokeOpacity={0.26}
                    strokeLinejoin="round"
                  />
                )}
                <polygon
                  points={points}
                  fill="var(--surface-elevated)"
                  fillOpacity={0.96}
                  stroke={active ? selectedCat.color : 'var(--border-subtle)'}
                  strokeWidth={active ? 2 : 1.5}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

        {shape !== 'sector' &&
          RADIAL_CATEGORIES.map((cat) => {
            const pos = ring1Positions.get(cat.id);
            if (!pos) return null;
            const active = selectedCat?.id === cat.id;
            return (
              <g key={`ray1-${cat.id}`}>
                {active && (
                  <line
                    x1={cx}
                    y1={cy}
                    x2={pos.x}
                    y2={pos.y}
                    stroke={cat.color}
                    strokeWidth={7}
                    strokeOpacity={0.24}
                    strokeLinecap="round"
                  />
                )}
                <line
                  x1={cx}
                  y1={cy}
                  x2={pos.x}
                  y2={pos.y}
                  stroke={active ? cat.color : 'var(--border-hover)'}
                  strokeWidth={active ? 2.5 : 1.5}
                  strokeOpacity={active ? 1 : 0.82}
                  strokeLinecap="round"
                />
              </g>
            );
          })}

        {shape !== 'sector' &&
          selectedCat &&
          activeRing1Pos &&
          selectedCat.options.map((opt) => {
            const pos2 = ring2Positions.get(opt.id);
            if (!pos2) return null;
            const active = activeOptId === opt.id;
            return (
              <g key={`ray2-${opt.id}`}>
                {active && (
                  <line
                    x1={activeRing1Pos.x}
                    y1={activeRing1Pos.y}
                    x2={pos2.x}
                    y2={pos2.y}
                    stroke={selectedCat.color}
                    strokeWidth={7}
                    strokeOpacity={0.26}
                    strokeLinecap="round"
                  />
                )}
                <line
                  x1={activeRing1Pos.x}
                  y1={activeRing1Pos.y}
                  x2={pos2.x}
                  y2={pos2.y}
                  stroke={selectedCat.color}
                  strokeWidth={active ? 2.5 : 1.5}
                  strokeOpacity={active ? 1 : 0.6}
                  strokeLinecap="round"
                />
              </g>
            );
          })}

        {shape === 'circle' && activeRing2Pos && selectedCat && (
          <circle
            cx={activeRing2Pos.x}
            cy={activeRing2Pos.y}
            r={25}
            fill="none"
            stroke={selectedCat.color}
            strokeWidth={2}
            strokeOpacity={0.55}
          />
        )}
      </svg>

      {/* Środek: przycisk zamknięcia podglądu */}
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
        const circle = shape === 'circle';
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
              handleSelectCategory(cat.id);
            }}
            style={{
              left: `${pos.x}px`,
              top: `${pos.y}px`,
              opacity: circle
                ? isDimmed
                  ? 0.52
                  : 1
                : isDimmed
                  ? 0.58
                  : 1,
              ...(circle
                ? {
                    borderColor: isSelected ? cat.color : undefined,
                    boxShadow: isSelected
                      ? `0 0 18px 2px ${cat.color}, 0 0 0 1.5px ${cat.color}`
                      : undefined,
                    transform: `translate(-50%, -50%) scale(${isSelected ? 1.08 : 1})`,
                  }
                : {}),
            }}
            className={`absolute z-[14] flex h-11 min-h-[44px] w-11 min-w-[44px] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none ${
              circle
                ? 'rounded-full border-2 border-[var(--border-subtle)] bg-[var(--surface-elevated)] shadow-[var(--shadow-popover)]'
                : 'border-0 bg-transparent shadow-none'
            }`}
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
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-2 -top-2 rounded-[4px] bg-[var(--accent-primary)] px-1 py-px font-mono text-[8px] leading-tight tabular-nums text-[var(--accent-primary-fg)] shadow-sm"
            >
              W1·{cat.code}
            </span>
          </button>
        );
      })}

      {/* Pierścień 2: opcje wybranej kategorii (W2·x.y) */}
      {selectedCat &&
        selectedCat.options.map((opt) => {
          const pos2 = ring2Positions.get(opt.id);
          if (!pos2) return null;
          const isOptActive = activeOptId === opt.id;
          const circle = shape === 'circle';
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
                ...(circle
                  ? {
                      borderColor: isOptActive
                        ? selectedCat.color
                        : undefined,
                      boxShadow: isOptActive
                        ? `0 0 18px 2px ${selectedCat.color}, 0 0 0 1.5px ${selectedCat.color}`
                        : undefined,
                      transform: `translate(-50%, -50%) scale(${isOptActive ? 1.1 : 1})`,
                    }
                  : {}),
              }}
              className={`salva-fade-in absolute z-[15] flex h-11 min-h-[44px] w-11 min-w-[44px] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none ${
                circle
                  ? 'rounded-full border-2 border-[var(--border-subtle)] bg-[var(--surface-elevated)] shadow-[var(--shadow-popover)]'
                  : 'border-0 bg-transparent shadow-none'
              }`}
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
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 -top-2 rounded-[4px] border border-[var(--border-strong)] bg-[var(--surface-primary)] px-1 py-px font-mono text-[8px] leading-tight tabular-nums text-[var(--text-primary)] shadow-sm"
              >
                W2·{opt.code}
              </span>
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
