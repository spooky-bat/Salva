import { create } from 'zustand';
import { platform } from '@/lib/platform';
import { loadStored, saveStored } from '@/lib/persist';

/**
 * Publiczny kontrakt preferencji siatek współdzielony między modułem siatek
 * (rysowanie + HUD) a modułem ustawień (UI). Dzięki temu moduły nie importują
 * swojego wnętrza.
 */

export type GridSystemId = 'mgrs' | 'utm' | 'wgs84';
export type GridHighlightColorId = 'neutral' | 'teal' | 'green' | 'orange';
export type GridBrightnessLevel = 25 | 50 | 75 | 100;

export const GRID_SYSTEMS: GridSystemId[] = ['mgrs', 'utm', 'wgs84'];
export const GRID_HIGHLIGHT_ORDER: GridHighlightColorId[] = [
  'neutral',
  'teal',
  'green',
  'orange',
];
export const GRID_BRIGHTNESS_LEVELS: GridBrightnessLevel[] = [25, 50, 75, 100];

/** Kolory podświetlenia siatek dopasowane do ciemnej mapy (jak w Horyzoncie). */
export const GRID_HIGHLIGHT_SWATCH: Record<GridHighlightColorId, string> = {
  neutral: '#ededed',
  teal: '#2dd4bf',
  green: '#4ade80',
  orange: '#fb923c',
};

export interface GridPrefs {
  /** Na raz rysowana jest tylko jedna siatka. */
  system: GridSystemId;
  highlightColor: GridHighlightColorId;
  brightness: GridBrightnessLevel;
  /**
   * Zarezerwowane pod przyszłą jasną mapę: automatycznie dobiera jasność
   * (i docelowo wariant koloru) do tła mapy. W tym momencie nie ma przełącznika
   * w UI, bo aplikacja ma wyłącznie ciemną mapę.
   */
  autoContrast: boolean;
}

export interface GridAppearance {
  color: string;
  effectiveBrightness: GridBrightnessLevel;
  factor: number;
}

const STORAGE_KEY = 'salva.grids.prefs.v2';
const LEGACY_STORAGE_KEY = 'salva.grids.prefs.v1';

const DEFAULT_PREFS: GridPrefs = {
  system: 'mgrs',
  highlightColor: 'teal',
  brightness: 50,
  autoContrast: true,
};

function isSystem(value: unknown): value is GridSystemId {
  return value === 'mgrs' || value === 'utm' || value === 'wgs84';
}

function isColor(value: unknown): value is GridHighlightColorId {
  return (
    value === 'neutral' ||
    value === 'teal' ||
    value === 'green' ||
    value === 'orange'
  );
}

function isBrightness(value: unknown): value is GridBrightnessLevel {
  return value === 25 || value === 50 || value === 75 || value === 100;
}

function sanitize(raw: unknown): GridPrefs {
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFS;
  const obj = raw as Record<string, unknown>;
  return {
    system: isSystem(obj.system) ? obj.system : DEFAULT_PREFS.system,
    highlightColor: isColor(obj.highlightColor)
      ? obj.highlightColor
      : DEFAULT_PREFS.highlightColor,
    brightness: isBrightness(obj.brightness)
      ? obj.brightness
      : DEFAULT_PREFS.brightness,
    autoContrast:
      typeof obj.autoContrast === 'boolean'
        ? obj.autoContrast
        : DEFAULT_PREFS.autoContrast,
  };
}

/** Stare preferencje v1 miały trzy niezależne przełączniki — wybieramy pierwszą włączoną siatkę. */
function migrateLegacy(raw: unknown): GridPrefs {
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFS;
  const obj = raw as Record<string, unknown>;
  const en =
    obj.enabled && typeof obj.enabled === 'object'
      ? (obj.enabled as Record<string, unknown>)
      : {};
  const system = GRID_SYSTEMS.find((id) => en[id] === true) ?? DEFAULT_PREFS.system;
  return sanitize({ ...obj, system });
}

function loadInitial(): GridPrefs {
  const current = loadStored<unknown>(STORAGE_KEY, null);
  const legacy = loadStored<unknown>(LEGACY_STORAGE_KEY, null);
  if (current) {
    // Sprzątamy nieaktualny klucz v1, jeśli został po migracji.
    if (legacy !== null) platform.storage.remove(LEGACY_STORAGE_KEY);
    return sanitize(current);
  }
  if (legacy === null) return DEFAULT_PREFS;
  platform.storage.remove(LEGACY_STORAGE_KEY);
  return migrateLegacy(legacy);
}

/**
 * Wyznacza finalny kolor i jasność siatek. Aplikacja ma tylko ciemną mapę,
 * więc automatyczny kontrast działa jak w Horyzoncie dla trybu ciemnego:
 * 100% → 75%, 25% → 50%, pozostałe bez zmian.
 */
export function resolveGridAppearance(
  prefs: Pick<GridPrefs, 'highlightColor' | 'brightness' | 'autoContrast'>
): GridAppearance {
  const effectiveBrightness: GridBrightnessLevel = prefs.autoContrast
    ? prefs.brightness === 100
      ? 75
      : prefs.brightness === 25
        ? 50
        : prefs.brightness
    : prefs.brightness;
  return {
    color:
      GRID_HIGHLIGHT_SWATCH[prefs.highlightColor] ??
      GRID_HIGHLIGHT_SWATCH.teal,
    effectiveBrightness,
    factor: effectiveBrightness / 100,
  };
}

interface GridPrefsState extends GridPrefs {
  setSystem: (system: GridSystemId) => void;
  setHighlightColor: (color: GridHighlightColorId) => void;
  setBrightness: (brightness: GridBrightnessLevel) => void;
  setAutoContrast: (autoContrast: boolean) => void;
}

function persist(state: GridPrefsState): void {
  saveStored(STORAGE_KEY, {
    system: state.system,
    highlightColor: state.highlightColor,
    brightness: state.brightness,
    autoContrast: state.autoContrast,
  });
}

export const useGridPrefsStore = create<GridPrefsState>((set, get) => ({
  ...loadInitial(),

  setSystem: (system) => {
    if (!isSystem(system)) return;
    set({ system });
    persist(get());
  },

  setHighlightColor: (highlightColor) => {
    set({ highlightColor });
    persist(get());
  },

  setBrightness: (brightness) => {
    set({ brightness });
    persist(get());
  },

  setAutoContrast: (autoContrast) => {
    set({ autoContrast });
    persist(get());
  },
}));
