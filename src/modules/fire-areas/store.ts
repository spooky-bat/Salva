import { create } from 'zustand';
import { loadStored, saveStored } from '@/lib/persist';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import {
  loadSessionStored,
  registerSessionParticipant,
  saveSessionStored,
} from '@/lib/contracts/sessions';

/** Domyślny promień obszaru w prototypie (m). */
export const FIRE_AREA_DEFAULT_RADIUS_M = 300;
export const FIRE_AREA_MIN_RADIUS_M = 100;
export const FIRE_AREA_MAX_RADIUS_M = 2000;
export const FIRE_AREA_RADIUS_STEP_M = 100;

export const FIRE_AREA_INTENSITY_MIN = 10;
export const FIRE_AREA_INTENSITY_MAX = 100;
export const FIRE_AREA_INTENSITY_STEP = 10;
export const FIRE_AREA_INTENSITY_DEFAULT = 40;

export function clampFireAreaIntensity(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return FIRE_AREA_INTENSITY_DEFAULT;
  }
  const stepped =
    Math.round(value / FIRE_AREA_INTENSITY_STEP) * FIRE_AREA_INTENSITY_STEP;
  return Math.min(
    FIRE_AREA_INTENSITY_MAX,
    Math.max(FIRE_AREA_INTENSITY_MIN, stepped)
  );
}

/** Paleta kolorów grup (cykliczna). */
export const FIRE_AREA_GROUP_COLORS = [
  '#67b8cc',
  '#3fb950',
  '#fbbf24',
  '#f87171',
  '#a5b4fc',
  '#f472b6',
] as const;

export function fireAreaGroupColor(group: number): string {
  const idx =
    ((Math.max(1, group) - 1) % FIRE_AREA_GROUP_COLORS.length +
      FIRE_AREA_GROUP_COLORS.length) %
    FIRE_AREA_GROUP_COLORS.length;
  return FIRE_AREA_GROUP_COLORS[idx];
}

export interface FireArea {
  id: string;
  group: number;
  lat: number;
  lon: number;
  radiusM: number;
  /** Globalny numer porządkowy obszaru (etykieta domyślna „Obszar N”). */
  seq: number;
  /** Opcjonalna nazwa nadana przez użytkownika. */
  name?: string;
}

interface PersistedFireAreas {
  groups: number[];
  activeGroup: number | null;
  areas: FireArea[];
  nextSeq: number;
}

interface FireAreasState extends PersistedFireAreas {
  /** Preferencja globalna (wspólna dla sesji): intensywność kolorów 10–100%. */
  intensity: number;
  /** Prototypowe wskazanie środka nowego obszaru kursorem (środek mapy). */
  pendingAdd: boolean;
  /** Promień tworzonego obszaru (podgląd na mapie, zmieniany − / +). */
  pendingRadiusM: number;
  /** Ostatnio wybrany obszar do przybliżenia (klik na liście). */
  focusedAreaId: string | null;
  /** Licznik żądań dopasowania widoku do obszaru/grupy. */
  focusTick: number;
  setIntensity: (percent: number) => void;
  addGroup: () => void;
  setActiveGroup: (group: number) => void;
  focusArea: (id: string) => void;
  deleteGroup: (group: number) => void;
  startAddArea: () => void;
  cancelAddArea: () => void;
  adjustPendingRadius: (deltaM: number) => void;
  addArea: (lat: number, lon: number) => void;
  deleteArea: (id: string) => void;
  renameArea: (id: string, name: string) => void;
}

const STORAGE_KEY = 'salva.fire-areas.v1';
/** Preferencja wyglądu — globalna, niezależna od sesji. */
const APPEARANCE_KEY = 'salva.fire-areas.appearance.v1';

function loadIntensity(): number {
  const stored = loadStored<{ intensity?: unknown }>(APPEARANCE_KEY, {});
  // Migracja z wersji, w której intensywność była w kluczu obszarów.
  const legacy = loadStored<{ intensity?: unknown }>(STORAGE_KEY, {});
  return clampFireAreaIntensity(stored?.intensity ?? legacy?.intensity);
}

function normalizePersisted(raw: unknown): PersistedFireAreas {
  const fallback: PersistedFireAreas = {
    groups: [1],
    activeGroup: 1,
    areas: [],
    nextSeq: 1,
  };
  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as Partial<PersistedFireAreas>;
  const groups = Array.isArray(data.groups)
    ? Array.from(
        new Set(
          data.groups.filter(
            (g): g is number => typeof g === 'number' && Number.isFinite(g)
          )
        )
      ).sort((a, b) => a - b)
    : fallback.groups;
  const activeGroup =
    typeof data.activeGroup === 'number' &&
    groups.includes(data.activeGroup)
      ? data.activeGroup
      : (groups[0] ?? null);
  const areas: FireArea[] = Array.isArray(data.areas)
    ? data.areas
        .filter(
          (a): a is FireArea =>
            Boolean(a) &&
            typeof a.id === 'string' &&
            typeof a.group === 'number' &&
            groups.includes(a.group) &&
            typeof a.lat === 'number' &&
            typeof a.lon === 'number' &&
            typeof a.radiusM === 'number' &&
            typeof a.seq === 'number'
        )
        .map((a) => ({
          ...a,
          name: typeof a.name === 'string' ? a.name : undefined,
        }))
    : [];
  const maxSeq = areas.reduce((m, a) => Math.max(m, a.seq), 0);
  const nextSeq =
    typeof data.nextSeq === 'number' && data.nextSeq > maxSeq
      ? data.nextSeq
      : maxSeq + 1;
  return { groups, activeGroup, areas, nextSeq };
}

function persist(state: PersistedFireAreas): void {
  saveSessionStored<PersistedFireAreas>(STORAGE_KEY, {
    groups: state.groups,
    activeGroup: state.activeGroup,
    areas: state.areas,
    nextSeq: state.nextSeq,
  });
}

function loadPersisted(): PersistedFireAreas {
  return normalizePersisted(
    loadSessionStored<PersistedFireAreas | null>(STORAGE_KEY, null)
  );
}

export const useFireAreasStore = create<FireAreasState>((set, get) => ({
  ...loadPersisted(),
  intensity: loadIntensity(),
  pendingAdd: false,
  pendingRadiusM: FIRE_AREA_DEFAULT_RADIUS_M,
  focusedAreaId: null,
  focusTick: 0,

  setIntensity: (percent) => {
    const intensity = clampFireAreaIntensity(percent);
    set({ intensity });
    saveStored(APPEARANCE_KEY, { intensity });
  },

  addGroup: () => {
    const { groups } = get();
    const next = (groups.length ? Math.max(...groups) : 0) + 1;
    const nextGroups = [...groups, next];
    set({ groups: nextGroups, activeGroup: next });
    persist({ ...get(), groups: nextGroups, activeGroup: next });
  },

  setActiveGroup: (group) => {
    if (!get().groups.includes(group)) return;
    set((s) => ({
      activeGroup: group,
      focusedAreaId: null,
      focusTick: s.focusTick + 1,
    }));
    persist(get());
  },

  focusArea: (id) => {
    if (!get().areas.some((a) => a.id === id)) return;
    set((s) => ({
      focusedAreaId: id,
      focusTick: s.focusTick + 1,
    }));
  },

  deleteGroup: (group) => {
    const state = get();
    if (!state.groups.includes(group)) return;
    // (pendingRadiusM resetowany niżej, gdy usuwana jest aktywna grupa)
    const nextGroups = state.groups.filter((g) => g !== group);
    const nextAreas = state.areas.filter((a) => a.group !== group);
    let nextActive = state.activeGroup;
    if (nextActive === group) {
      const lower = nextGroups.filter((g) => g < group);
      const higher = nextGroups.filter((g) => g > group);
      nextActive = lower.length
        ? lower[lower.length - 1]
        : higher.length
          ? higher[0]
          : null;
    }
    set((s) => ({
      groups: nextGroups,
      areas: nextAreas,
      activeGroup: nextActive,
      pendingAdd: nextActive === null ? false : s.pendingAdd,
      pendingRadiusM:
        nextActive === null ? FIRE_AREA_DEFAULT_RADIUS_M : s.pendingRadiusM,
      focusedAreaId:
        s.focusedAreaId && nextAreas.some((a) => a.id === s.focusedAreaId)
          ? s.focusedAreaId
          : null,
      focusTick: nextActive !== null ? s.focusTick + 1 : s.focusTick,
    }));
    persist({
      ...get(),
      groups: nextGroups,
      areas: nextAreas,
      activeGroup: nextActive,
    });
  },

  startAddArea: () => {
    // Dodawanie obszaru predefiniowanego wykonuje się poza trybem ostrzału.
    useFireModeStore.getState().exit();
    set({ pendingAdd: true, pendingRadiusM: FIRE_AREA_DEFAULT_RADIUS_M });
  },

  cancelAddArea: () =>
    set({
      pendingAdd: false,
      pendingRadiusM: FIRE_AREA_DEFAULT_RADIUS_M,
    }),

  adjustPendingRadius: (deltaM) => {
    const current = get().pendingRadiusM;
    const next = Math.max(
      FIRE_AREA_MIN_RADIUS_M,
      Math.min(FIRE_AREA_MAX_RADIUS_M, current + deltaM)
    );
    if (next !== current) set({ pendingRadiusM: next });
  },

  addArea: (lat, lon) => {
    const { activeGroup, areas, nextSeq, pendingRadiusM } = get();
    if (activeGroup === null) return;
    const area: FireArea = {
      id: `area-${nextSeq}`,
      group: activeGroup,
      lat,
      lon,
      radiusM: pendingRadiusM,
      seq: nextSeq,
    };
    const nextAreas = [...areas, area];
    set({
      areas: nextAreas,
      nextSeq: nextSeq + 1,
      pendingAdd: false,
      pendingRadiusM: FIRE_AREA_DEFAULT_RADIUS_M,
    });
    persist({ ...get(), areas: nextAreas, nextSeq: nextSeq + 1 });
  },

  deleteArea: (id) => {
    const nextAreas = get().areas.filter((a) => a.id !== id);
    set((s) => ({
      areas: nextAreas,
      focusedAreaId: s.focusedAreaId === id ? null : s.focusedAreaId,
    }));
    persist({ ...get(), areas: nextAreas });
  },

  renameArea: (id, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const nextAreas = get().areas.map((a) =>
      a.id === id ? { ...a, name: trimmed } : a
    );
    set({ areas: nextAreas });
    persist({ ...get(), areas: nextAreas });
  },
}));

registerSessionParticipant('fire-areas', () => {
  useFireAreasStore.setState({
    ...loadPersisted(),
    pendingAdd: false,
    pendingRadiusM: FIRE_AREA_DEFAULT_RADIUS_M,
    focusedAreaId: null,
  });
});
