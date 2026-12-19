import type { MessageKey } from '@/lib/i18n';

/** Style renderowania podkładu mapy (parametry rastera OSM — bez wymiany kafli). */
export type MapStyleId = 'dark' | 'night' | 'contrast' | 'light';

export const MAP_STYLE_ORDER: MapStyleId[] = [
  'dark',
  'night',
  'contrast',
  'light',
];

export interface MapStylePreset {
  labelKey: MessageKey;
  /** Kolor tła pod półprzezroczystymi kaflami. */
  background: string;
  /** Parametry malowania warstwy `osm-tiles` (raster-*). */
  osm: {
    opacity: number;
    saturation: number;
    brightnessMin: number;
    brightnessMax: number;
    contrast: number;
    hueRotate: number;
  };
  /** Kolor podglądu (kafelek w Ustawieniach → Wygląd). */
  swatch: string;
}

export const MAP_STYLE_PRESETS: Record<MapStyleId, MapStylePreset> = {
  dark: {
    labelKey: 'appearance.mapStyles.dark',
    background: '#0a0a0a',
    osm: {
      opacity: 0.85,
      saturation: -0.9,
      brightnessMin: 0.04,
      brightnessMax: 0.34,
      contrast: 0.3,
      hueRotate: 0,
    },
    swatch: '#2a2f2c',
  },
  night: {
    labelKey: 'appearance.mapStyles.night',
    background: '#05080d',
    osm: {
      opacity: 0.85,
      saturation: -1,
      brightnessMin: 0.02,
      brightnessMax: 0.24,
      contrast: 0.35,
      hueRotate: 190,
    },
    swatch: '#1b2a3a',
  },
  contrast: {
    labelKey: 'appearance.mapStyles.contrast',
    background: '#0a0a0a',
    osm: {
      opacity: 0.9,
      saturation: -1,
      brightnessMin: 0.02,
      brightnessMax: 0.55,
      contrast: 0.6,
      hueRotate: 0,
    },
    swatch: '#3a3a3a',
  },
  light: {
    labelKey: 'appearance.mapStyles.light',
    background: '#d9d9d9',
    osm: {
      opacity: 1,
      saturation: -0.15,
      brightnessMin: 0.15,
      brightnessMax: 0.95,
      contrast: 0.05,
      hueRotate: 0,
    },
    swatch: '#c9cdbf',
  },
};

export const DEFAULT_MAP_STYLE: MapStyleId = 'dark';

export function isMapStyleId(value: unknown): value is MapStyleId {
  return (
    value === 'dark' ||
    value === 'night' ||
    value === 'contrast' ||
    value === 'light'
  );
}

export function getMapStylePreset(id: MapStyleId): MapStylePreset {
  return MAP_STYLE_PRESETS[id] ?? MAP_STYLE_PRESETS[DEFAULT_MAP_STYLE];
}
