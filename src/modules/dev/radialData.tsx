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
} from 'lucide-react';
import type { RadialMenuShape } from '@/lib/contracts/dev';

export type NodeIconName =
  | 'pin'
  | 'eye'
  | 'crosshair'
  | 'pen'
  | 'shapes'
  | 'layers'
  | 'compass'
  | 'radio';

export interface RadialOption {
  id: string;
  code: string;
  icon: NodeIconName;
}

export interface RadialCategory {
  id: string;
  code: string;
  /** Kolor kategorii dobrany pod ciemny motyw (jak w Horyzoncie). */
  color: string;
  icon: NodeIconName;
  options: RadialOption[];
}

function makeOptions(prefix: string, icons: NodeIconName[]): RadialOption[] {
  return icons.map((icon, index) => {
    const code = `${prefix}.${index + 1}`;
    return { id: code, code, icon };
  });
}

/** 6 kategorii × 4 opcje — sloty W1/W2 podglądu menu pierścieniowego. */
export const RADIAL_CATEGORIES: RadialCategory[] = [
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

export function renderNodeIcon(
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

export function buildSectorPath(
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

export function buildHexagonPoints(
  cx: number,
  cy: number,
  radius: number
): string {
  const points: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return points.join(' ');
}

export const RADIAL_SHAPE_OPTIONS: Array<{
  shape: RadialMenuShape;
  labelKey: 'dev.shape.circle' | 'dev.shape.hexagon' | 'dev.shape.sector';
}> = [
  { shape: 'circle', labelKey: 'dev.shape.circle' },
  { shape: 'hexagon', labelKey: 'dev.shape.hexagon' },
  { shape: 'sector', labelKey: 'dev.shape.sector' },
];
