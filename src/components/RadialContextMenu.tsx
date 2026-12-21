import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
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
  requestObserverAzimuth,
  requestSetObserverAnchor,
  useContextMenuStore,
  type ContextMenuTarget,
} from '@/lib/contracts/contextMenu';
import { useDevPrefsStore } from '@/lib/contracts/dev';
import { FlatContextMenu } from './FlatContextMenu';
import { ObserverContextMenu } from './ObserverContextMenu';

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

/**
 * Odstęp krawędzi wycinków v3 od osi krzyża (px) — tyle samo, co odsunięcie
 * MapHint od poziomej linii celownika (`top: calc(50% + 10px)`).
 */
const V3_AXIS_GAP = 10;

/** Ćwiartki v3 (kolejność kategorii 1..4): [sx, sy] względem środka krzyża. */
const V3_QUADRANTS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], // góra-lewo
  [1, -1], // góra-prawo
  [1, 1], // dół-prawo
  [-1, 1], // dół-lewo
];

/** Liczba dodatkowych opcji (W2) w każdej ćwiartce v3. */
const V3_OPTION_COUNTS: readonly number[] = [2, 3, 4, 0];

/** Łączna szerokość przerwy między sąsiednimi opcjami W2 w v3 (px). */
const V3_W2_GAP_TOTAL = 10;
/** Stały slot kątowy opcji W2 w v3 — 30° (do 12 wokół pełnego pierścienia). */
const V3_W2_SLOT = Math.PI / 6;

interface HalfPlane {
  /** a*dx + b*dy >= c (współrzędne względem środka krzyża). */
  a: number;
  b: number;
  c: number;
}

/**
 * Półpłaszczyzny jednego wycinka W2 — ogólne dla dowolnej liczby opcji:
 * stały slot kątowy, przerwy o stałej szerokości wzdłuż promieni przez środek,
 * skrajne krawędzie odsunięte o V3_AXIS_GAP od promienia granicznego.
 * Brak ograniczenia do ćwiartki — przy większej liczbie opcje płynnie
 * przechodzą na sąsiednie ćwiartki i wypełniają pierścień dookoła.
 */
function v3OptionPlanes(
  angles: number[],
  index: number,
  gapHalf: number
): HalfPlane[] {
  const planes: HalfPlane[] = [];
  const count = angles.length;
  if (index > 0) {
    const beta = (angles[index - 1] + angles[index]) / 2;
    planes.push({
      a: -Math.sin(beta),
      b: Math.cos(beta),
      c: gapHalf,
    });
  }
  if (index < count - 1) {
    const beta = (angles[index] + angles[index + 1]) / 2;
    planes.push({
      a: Math.sin(beta),
      b: -Math.cos(beta),
      c: gapHalf,
    });
  }
  if (index === 0) {
    const beta = angles[0] - V3_W2_SLOT / 2;
    planes.push({
      a: -Math.sin(beta),
      b: Math.cos(beta),
      c: V3_AXIS_GAP,
    });
  }
  if (index === count - 1) {
    const beta = angles[count - 1] + V3_W2_SLOT / 2;
    planes.push({
      a: Math.sin(beta),
      b: -Math.cos(beta),
      c: V3_AXIS_GAP,
    });
  }
  return planes;
}

/**
 * Wycinek pierścienia W2 w v3: przecięcie pierścienia z półpłaszczyznami
 * (przerwy o stałej szerokości wzdłuż promieni przez środek krzyża).
 * Krawędzie łuków aproksymowane gęstym próbkowaniem kątowym (0,5°).
 */
function buildV3OptionPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  planes: HalfPlane[]
): string {
  const stepDeg = 0.5;
  const outerPts: Array<[number, number]> = [];
  const innerPts: Array<[number, number]> = [];
  for (let deg = -180; deg < 180; deg += stepDeg) {
    const th = (deg * Math.PI) / 180;
    const cos = Math.cos(th);
    const sin = Math.sin(th);
    let lo = innerR;
    let hi = outerR;
    let ok = true;
    for (const plane of planes) {
      const k = plane.a * cos + plane.b * sin;
      if (Math.abs(k) < 1e-9) {
        if (plane.c > 1e-9) {
          ok = false;
          break;
        }
        continue;
      }
      const limit = plane.c / k;
      if (k > 0) {
        if (limit > lo) lo = limit;
      } else if (limit < hi) {
        hi = limit;
      }
      if (hi < lo - 1e-6) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    lo = Math.max(lo, innerR);
    hi = Math.min(hi, outerR);
    if (hi - lo < 0.05) continue;
    outerPts.push([cx + hi * cos, cy + hi * sin]);
    innerPts.push([cx + lo * cos, cy + lo * sin]);
  }
  if (outerPts.length < 2) return '';
  const pts = [...outerPts, ...innerPts.reverse()];
  return (
    'M ' +
    pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ') +
    ' Z'
  );
}

function v3OptionId(catCode: string, n: number): string {
  return `v3-${catCode}-${n}`;
}

function makeV3Options(catCode: string, count: number): RadialOption[] {
  return Array.from({ length: count }, (_, i) => {
    const code = String(i + 1);
    return { id: v3OptionId(catCode, i + 1), code, icon: 'pin' };
  });
}

/**
 * Wycinek pierścienia w ćwiartce (v3) z krawędziami równoległymi do linii
 * krzyża: pionową i poziomą, odsuniętymi o `gap` px od osi (zamiast
 * promienistych cięć ze środka).
 */
function buildQuadrantSectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  gap: number,
  sx: number,
  sy: number
): string {
  const outerOnAxis = Math.sqrt(Math.max(0, outerR * outerR - gap * gap));
  const innerOnAxis = Math.sqrt(Math.max(0, innerR * innerR - gap * gap));
  const x1 = cx + sx * outerOnAxis;
  const y1 = cy + sy * gap;
  const x2 = cx + sx * gap;
  const y2 = cy + sy * outerOnAxis;
  const x3 = cx + sx * gap;
  const y3 = cy + sy * innerOnAxis;
  const x4 = cx + sx * innerOnAxis;
  const y4 = cy + sy * gap;
  const outerSweep = sx === sy ? 1 : 0;

  return [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `A ${outerR} ${outerR} 0 0 ${outerSweep} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    `L ${x3.toFixed(1)} ${y3.toFixed(1)}`,
    `A ${innerR} ${innerR} 0 0 ${1 - outerSweep} ${x4.toFixed(1)} ${y4.toFixed(1)}`,
    'Z',
  ].join(' ');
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
  /** 'pointer' — środek menu w punkcie kliknięcia (v1), 'center' — na krzyżu mapy (v3). */
  anchor?: 'pointer' | 'center';
  /**
   * 'v1' — 6 kategorii + W2, środkowy X (pierścieniowe klasyczne);
   * 'v3' — 4 wycinki W1 w ćwiartkach wokół krzyża, bez X i bez W2.
   */
  variant?: 'v1' | 'v3';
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
  anchor = 'pointer',
  variant = 'v1',
  onClose,
}: RadialContextMenuProps) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [activeCatId, setActiveCatId] = useState<string | null>(null);
  const [activeOptId, setActiveOptId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pointerRef = useRef<{
    id: number;
    x: number;
    y: number;
  } | null>(null);

  // Menu jest pozycjonowane względem obszaru mapy (rodzica), nie całego okna.
  // Pomiar przed pierwszym malowaniem (useLayoutEffect) — bez mignięcia w rogu.
  useLayoutEffect(() => {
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

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 1800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const layout = useMemo(() => {
    const w = size.w || 320;
    const h = size.h || 260;
    const compact = h < 460 || w < 520;
    const ring1Radius = compact ? 64 : 78;
    const ring2Radius = compact ? 118 : 142;
    // Obszar mapy nie zawiera już lewego paska (jest osobną kolumną układu).
    const railW = 0;

    // v1: menu przy kliknięciu (dociągnięte do krawędzi);
    // v3: zawsze dokładnie na środku mapy (krzyżu), nawet na wąskim ekranie.
    const padX = ring2Radius + 28;
    const padTop = ring2Radius + 56;
    const padBottom = ring2Radius + 28;
    const cx =
      anchor === 'center'
        ? w / 2
        : Math.max(railW + padX, Math.min(w - padX, target.x));
    const cy =
      anchor === 'center'
        ? h / 2
        : Math.max(padTop, Math.min(h - padBottom, target.y));

    const ring1Positions = new Map<string, PositionedNode>();
    const categories =
      variant === 'v3' ? RADIAL_CATEGORIES.slice(0, 4) : RADIAL_CATEGORIES;
    const count = categories.length;
    const step = (Math.PI * 2) / count;
    // v3: 4 wycinki wyśrodkowane w ćwiartkach (przekątne), przerwy na osiach krzyża.
    const startAngle = variant === 'v3' ? -Math.PI * 0.75 : -Math.PI / 2;

    categories.forEach((cat, idx) => {
      const angle = startAngle + idx * step;
      ring1Positions.set(cat.id, {
        x: cx + ring1Radius * Math.cos(angle),
        y: cy + ring1Radius * Math.sin(angle),
        angle,
      });
    });

    const ring2Positions = new Map<string, PositionedNode>();
    const selectedCat =
      categories.find((c) => c.id === activeCatId) ?? null;
    if (selectedCat) {
      const parentPos = ring1Positions.get(selectedCat.id);
      const baseAngle = parentPos ? parentPos.angle : -Math.PI / 2;
      const catIndex = categories.indexOf(selectedCat);
      const optCount =
        variant === 'v3'
          ? (V3_OPTION_COUNTS[catIndex] ?? 0)
          : selectedCat.options.length;
      const optionIds =
        variant === 'v3'
          ? Array.from({ length: optCount }, (_, i) =>
              v3OptionId(selectedCat.code, i + 1)
            )
          : selectedCat.options.map((opt) => opt.id);
      const fanSpread =
        optCount > 0
          ? Math.min(Math.PI * 0.72, Math.max(0.7, optCount * 0.36))
          : 0;

      optionIds.forEach((optId, idx) => {
        const angle =
          variant === 'v3'
            ? baseAngle + (idx - (optCount - 1) / 2) * V3_W2_SLOT
            : baseAngle +
              (optCount === 1 ? 0 : idx / (optCount - 1) - 0.5) * fanSpread;
        const rawX = cx + ring2Radius * Math.cos(angle);
        const rawY = cy + ring2Radius * Math.sin(angle);
        ring2Positions.set(optId, {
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
  }, [size, target, activeCatId, anchor, variant]);

  const { cx, cy, ring1Radius, ring1Positions, ring2Positions, selectedCat } =
    layout;

  const azimuthMenuMode =
    variant === 'v3' && Boolean(target.azimuthObserverId);
  const observerMode =
    variant === 'v3' && !azimuthMenuMode && Boolean(target.observerId);
  const singleActionMode = observerMode || azimuthMenuMode;
  const categories =
    variant === 'v3' ? RADIAL_CATEGORIES.slice(0, 4) : RADIAL_CATEGORIES;
  const activeOptions = selectedCat
    ? variant === 'v3'
      ? makeV3Options(
          selectedCat.code,
          V3_OPTION_COUNTS[categories.indexOf(selectedCat)] ?? 0
        )
      : selectedCat.options
    : [];
  const activeOpt =
    activeOptions.find((o) => o.id === activeOptId) ?? null;
  const activeCat =
    variant === 'v3'
      ? (categories.find((c) => c.id === activeCatId) ?? null)
      : selectedCat;

  const ring1StepAngle = (Math.PI * 2) / categories.length;
  const ring2OptionCount = activeOptions.length;
  const ring2FanSpread =
    ring2OptionCount > 0
      ? Math.min(Math.PI * 0.72, Math.max(0.7, ring2OptionCount * 0.36))
      : 0;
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
    setNotice(null);
    setPicked(`${opt.code} · ${optLabel(opt)}`);
  };

  const coordsHint =
    typeof target.lat === 'number' && typeof target.lon === 'number'
      ? ` · ${target.lat.toFixed(4)}, ${target.lon.toFixed(4)}`
      : '';

  const v3CountFor = (cat: RadialCategory) =>
    V3_OPTION_COUNTS[categories.indexOf(cat)] ?? 0;

  const activateCat = (cat: RadialCategory, toggleOnSame = false) => {
    if (variant === 'v3') {
      const count = v3CountFor(cat);
      if (count === 0) {
        setActiveCatId(cat.id);
        setActiveOptId(null);
        setPicked(null);
        setNotice(t('dev.radial.noOptions'));
        return;
      }
      if (toggleOnSame && activeCatId === cat.id) {
        setActiveCatId(null);
        setActiveOptId(null);
        setPicked(null);
        setNotice(null);
        return;
      }
    }
    setActiveCatId(cat.id);
    setActiveOptId(null);
    setNotice(null);
  };

  const pointerPos = (e: ReactPointerEvent) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: ReactPointerEvent) => {
    if (variant !== 'v3' || singleActionMode) return;
    const p = pointerPos(e);
    if (!p) return;
    if (Math.hypot(p.x - cx, p.y - cy) > 48) return;
    pointerRef.current = { id: e.pointerId, x: p.x, y: p.y };
  };

  const handlePointerMove = (e: ReactPointerEvent) => {
    if (variant !== 'v3' || singleActionMode) return;
    const start = pointerRef.current;
    if (!start || start.id !== e.pointerId) return;
    const p = pointerPos(e);
    if (!p) return;
    const dx = p.x - cx;
    const dy = p.y - cy;
    if (Math.hypot(dx, dy) < 28) return;
    if (Math.abs(dx) < V3_AXIS_GAP || Math.abs(dy) < V3_AXIS_GAP) return;
    const sx = dx >= 0 ? 1 : -1;
    const sy = dy >= 0 ? 1 : -1;
    const idx = V3_QUADRANTS.findIndex(
      (q) => q[0] === sx && q[1] === sy
    );
    if (idx < 0) return;
    const cat = categories[idx];
    if (!cat || activeCatId === cat.id) return;
    activateCat(cat);
  };

  const handlePointerUp = (e: ReactPointerEvent) => {
    if (pointerRef.current?.id === e.pointerId) pointerRef.current = null;
  };

  return (
    <div
      ref={rootRef}
      role="menu"
      aria-label={t('dev.radial.ariaLabel')}
      data-radial-context-menu
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="pointer-events-auto absolute inset-0 z-[35] select-none touch-none"
    >
      {/* Przezroczysta warstwa — kliknięcie poza menu zamyka (bez przyciemniania tła) */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-transparent"
      />

      {/* Górny pasek: aktywna ścieżka kategorii → opcji */}
      <div className="pointer-events-none absolute left-1/2 top-2.5 z-30 flex max-w-[calc(100%-24px)] -translate-x-1/2 flex-col items-center gap-1.5">
        <div
          className={`pointer-events-auto flex max-w-full items-center gap-2 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs shadow-[var(--shadow-popover)]${
            variant === 'v3' ? ' hidden' : ''
          }`}
        >
          {activeCat ? (
            <>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: activeCat.color }}
              />
              {renderNodeIcon(
                activeCat.icon,
                'h-3.5 w-3.5 shrink-0 text-[var(--text-primary)]'
              )}
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {activeCat.code}
              </span>
              <span className="truncate text-[var(--text-secondary)]">
                {catLabel(activeCat)}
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
        {categories.map((cat, idx) => {
          const pos = ring1Positions.get(cat.id);
          if (!pos) return null;
          const active = singleActionMode
            ? idx === 0
            : activeCat?.id === cat.id;
          const dimmed = singleActionMode
            ? idx !== 0
            : Boolean(activeCat && !active);
          const halfStep = ring1StepAngle * 0.44;
          const quadrant = V3_QUADRANTS[idx] ?? V3_QUADRANTS[0];
          const d =
            variant === 'v3'
              ? buildQuadrantSectorPath(
                  cx,
                  cy,
                  ring1Radius - 21,
                  ring1Radius + 21,
                  V3_AXIS_GAP,
                  quadrant[0],
                  quadrant[1]
                )
              : buildSectorPath(
                  cx,
                  cy,
                  ring1Radius - 21,
                  ring1Radius + 21,
                  pos.angle - halfStep,
                  pos.angle + halfStep
                );
          return (
            <g
              key={`sec-${cat.id}`}
              opacity={singleActionMode ? (idx === 0 ? 1 : 0.28) : dimmed ? 0.56 : 1}
            >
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
          activeOptions.map((opt, optIdx) => {
            const pos = ring2Positions.get(opt.id);
            if (!pos) return null;
            const active = activeOptId === opt.id;
            const optAngle = Math.atan2(pos.y - cy, pos.x - cx);
            const optDist = Math.hypot(pos.x - cx, pos.y - cy);
            const innerR = Math.max(ring1Radius + 24, optDist - 21);
            const outerR = optDist + 21;
            let d: string;
            if (variant === 'v3') {
              const baseAngle =
                ring1Positions.get(selectedCat.id)?.angle ?? -Math.PI / 2;
              const angles = activeOptions.map(
                (_, i) =>
                  baseAngle + (i - (ring2OptionCount - 1) / 2) * V3_W2_SLOT
              );
              d = buildV3OptionPath(
                cx,
                cy,
                innerR,
                outerR,
                v3OptionPlanes(angles, optIdx, V3_W2_GAP_TOTAL / 2)
              );
            } else {
              d = buildSectorPath(
                cx,
                cy,
                innerR,
                outerR,
                optAngle - ring2SectorHalfStep,
                optAngle + ring2SectorHalfStep
              );
            }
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

      {/* Środek: zamknięcie menu (tylko v1 — w v3 w środku zostaje widoczny krzyż) */}
      {variant !== 'v3' && (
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
      )}

      {/* Pierścień 1: kategorie (W1·x) — w trybie obserwatora (v3) tylko
          ćwiartka 1 (góra-lewo) jest aktywną akcją „Azymut obserwacji”. */}
      {categories.map((cat, idx) => {
        const pos = ring1Positions.get(cat.id);
        if (!pos) return null;
        const isSelected = activeCatId === cat.id;
        const isDimmed = Boolean(activeCatId && !isSelected);
        const isObserverAction = singleActionMode && idx === 0;
        const isObserverDisabled = singleActionMode && idx !== 0;
        const actionLabel = azimuthMenuMode
          ? target.azimuthAnchorActive
            ? t('observers.aimAnchorDisable')
            : t('observers.aimAnchorEnable')
          : t('observers.azimuthMenuOption');
        return (
          <button
            key={cat.id}
            type="button"
            role="menuitem"
            disabled={isObserverDisabled}
            data-radial-slot={`W1·${cat.code}`}
            data-observer-action={
              isObserverAction
                ? azimuthMenuMode
                  ? 'aim-anchor-toggle'
                  : 'azimuth'
                : undefined
            }
            data-aim-anchor-active={
              azimuthMenuMode && isObserverAction
                ? target.azimuthAnchorActive
                  ? 'true'
                  : 'false'
                : undefined
            }
            aria-expanded={variant === 'v3' ? undefined : isSelected}
            aria-label={
              isObserverAction
                ? actionLabel
                : `${cat.code} · ${catLabel(cat)}`
            }
            onMouseEnter={() => {
              if (variant === 'v3' || singleActionMode) return;
              setActiveCatId(cat.id);
              setActiveOptId(null);
            }}
            onFocus={() => {
              if (variant === 'v3' || singleActionMode) return;
              setActiveCatId(cat.id);
              setActiveOptId(null);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (isObserverDisabled) return;
              if (isObserverAction && azimuthMenuMode && target.azimuthObserverId) {
                requestSetObserverAnchor(!target.azimuthAnchorActive);
                onClose();
                return;
              }
              if (isObserverAction && observerMode && target.observerId) {
                requestObserverAzimuth(target.observerId);
                onClose();
                return;
              }
              activateCat(cat, true);
            }}
            style={{
              left: `${pos.x}px`,
              top: `${pos.y}px`,
              opacity: isObserverDisabled ? 0.28 : isDimmed ? 0.58 : 1,
              color: isObserverAction ? cat.color : undefined,
            }}
            className={`absolute z-[14] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0.5 border-0 bg-transparent shadow-none transition-opacity focus-visible:outline-none ${
              isObserverAction
                ? 'h-auto min-h-[44px] w-[92px] cursor-pointer px-1 py-1'
                : 'h-11 min-h-[44px] w-11 min-w-[44px]'
            } ${
              isObserverDisabled
                ? 'pointer-events-none cursor-default'
                : 'cursor-pointer'
            }`}
          >
            <span
              className="flex items-center justify-center"
              style={{
                color: isSelected
                  ? cat.color
                  : isObserverAction
                    ? cat.color
                    : 'var(--text-primary)',
              }}
            >
              {renderNodeIcon(cat.icon, 'h-4 w-4')}
            </span>
            <span
              className={
                isObserverAction
                  ? 'max-w-[92px] text-center font-mono text-[9px] font-semibold uppercase leading-[1.15] tracking-[0.04em] text-[var(--text-primary)]'
                  : `font-mono text-[9px] font-semibold leading-none tabular-nums ${
                      isSelected
                        ? 'text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                    }`
              }
            >
              {isObserverAction ? actionLabel : cat.code}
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

      {/* Pierścień 2: opcje wybranej kategorii (W2·x.y) — v1: 4 opcje; v3: wachlarz 2/3/4/0 */}
      {!singleActionMode &&
        selectedCat &&
        activeOptions.map((opt) => {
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
              {variant === 'v3' ? (
                <span
                  className="font-mono text-[11px] font-semibold leading-none tabular-nums"
                  style={{
                    color: isOptActive
                      ? selectedCat.color
                      : 'var(--text-primary)',
                  }}
                >
                  {opt.code}
                </span>
              ) : (
                <>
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
                </>
              )}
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

      {(notice || picked) && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)]/95 px-3 py-2 font-mono text-[11px] text-[var(--text-primary)] shadow-[var(--shadow-popover)] backdrop-blur-md"
        >
          {notice ?? t('dev.radial.picked', { picked: picked ?? '' })}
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

  // Menu obserwatora: domyślnie w v3 (akcja w ćwiartce 1); stare v1/v2
  // (przełącznik w Deweloperskich) dostają dotychczasowe menu obserwatora.
  if (target.observerId && contextMenuVersion !== 'v3') {
    return (
      <ObserverContextMenu
        key={`observer-${target.observerId}-${target.x}-${target.y}`}
        target={target}
        onClose={close}
      />
    );
  }

  if (contextMenuVersion === 'v2') {
    return <FlatContextMenu key="v2" onClose={close} />;
  }

  return (
    <RadialContextMenu
      key={`${contextMenuVersion}-${target.x}-${target.y}-${target.forceIndices ? 'dev' : 'ptr'}`}
      target={target}
      anchor={contextMenuVersion === 'v3' ? 'center' : 'pointer'}
      variant={contextMenuVersion === 'v3' ? 'v3' : 'v1'}
      showDevIndices={showMenuSlots || Boolean(target.forceIndices)}
      onClose={close}
    />
  );
}
