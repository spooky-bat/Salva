import { create } from 'zustand';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import {
  loadSessionStored,
  registerSessionParticipant,
  saveSessionStored,
} from '@/lib/contracts/sessions';

export interface Observer {
  id: string;
  lat: number;
  lon: number;
  /** Globalny numer porządkowy (domyślna etykieta „Obserwator N”). */
  seq: number;
  /** Opcjonalna nazwa nadana przez użytkownika. */
  name?: string;
  /** Zapisany azymut obserwacji (stopnie od północy, zgodnie z ruchem wskazówek zegara). */
  azimuthDeg?: number;
  /** Zapisana odległość od obserwatora do centrum siatki (m). */
  distanceM?: number;
}

interface PersistedObservers {
  observers: Observer[];
  activeId: string | null;
  nextSeq: number;
}

interface ObserversState extends PersistedObservers {
  /** Trwa wskazywanie pozycji nowego obserwatora kursorem (środek mapy). */
  pendingAdd: boolean;
  /** Tryb wyznaczania azymutu obserwacji (wybrany obserwator + ręczne podglądy). */
  azimuthMode: {
    observerId: string;
    manualDeg: number | null;
    manualDistanceM: number | null;
    /** Celowanie 3D z kotwicą w pozycji obserwatora. */
    anchorToObserver: boolean;
  } | null;
  startAddObserver: () => void;
  cancelAddObserver: () => void;
  addObserver: (lat: number, lon: number) => void;
  setActiveObserver: (id: string) => void;
  deleteObserver: (id: string) => void;
  renameObserver: (id: string, name: string) => void;
  startAzimuth: (observerId: string) => void;
  setManualAzimuth: (deg: number | null) => void;
  setManualDistance: (distanceM: number | null) => void;
  setAnchorToObserver: (enabled: boolean) => void;
  confirmAzimuth: (
    observerId: string,
    azimuthDeg: number,
    distanceM: number
  ) => void;
  cancelAzimuth: () => void;
}

const STORAGE_KEY = 'salva.observers.v1';

function normalizePersisted(raw: unknown): PersistedObservers {
  const fallback: PersistedObservers = {
    observers: [],
    activeId: null,
    nextSeq: 1,
  };
  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as Partial<PersistedObservers>;
  const observers: Observer[] = Array.isArray(data.observers)
    ? data.observers
        .filter(
          (o): o is Observer =>
            Boolean(o) &&
            typeof o.id === 'string' &&
            typeof o.lat === 'number' &&
            typeof o.lon === 'number' &&
            typeof o.seq === 'number'
        )
        .map((o) => ({
          ...o,
          name: typeof o.name === 'string' ? o.name : undefined,
          azimuthDeg:
            typeof o.azimuthDeg === 'number' && Number.isFinite(o.azimuthDeg)
              ? o.azimuthDeg
              : undefined,
          distanceM:
            typeof o.distanceM === 'number' &&
            Number.isFinite(o.distanceM) &&
            o.distanceM >= 0
              ? o.distanceM
              : undefined,
        }))
    : [];
  const activeId =
    typeof data.activeId === 'string' &&
    observers.some((o) => o.id === data.activeId)
      ? data.activeId
      : (observers[0]?.id ?? null);
  const maxSeq = observers.reduce((m, o) => Math.max(m, o.seq), 0);
  const nextSeq =
    typeof data.nextSeq === 'number' && data.nextSeq > maxSeq
      ? data.nextSeq
      : maxSeq + 1;
  return { observers, activeId, nextSeq };
}

function persist(state: PersistedObservers): void {
  saveSessionStored<PersistedObservers>(STORAGE_KEY, {
    observers: state.observers,
    activeId: state.activeId,
    nextSeq: state.nextSeq,
  });
}

function loadPersisted(): PersistedObservers {
  return normalizePersisted(
    loadSessionStored<PersistedObservers | null>(STORAGE_KEY, null)
  );
}

const persisted = loadPersisted();

export const useObserversStore = create<ObserversState>((set, get) => ({
  ...persisted,
  pendingAdd: false,
  azimuthMode: null,

  startAddObserver: () => {
    // Dodawanie obserwatora wykonuje się poza trybem ostrzału.
    useFireModeStore.getState().exit();
    set({ pendingAdd: true, azimuthMode: null });
  },

  cancelAddObserver: () => set({ pendingAdd: false }),

  addObserver: (lat, lon) => {
    const { observers, nextSeq } = get();
    const observer: Observer = {
      id: `observer-${nextSeq}`,
      lat,
      lon,
      seq: nextSeq,
    };
    const nextObservers = [...observers, observer];
    set({
      observers: nextObservers,
      activeId: observer.id,
      nextSeq: nextSeq + 1,
      pendingAdd: false,
    });
    persist({
      observers: nextObservers,
      activeId: observer.id,
      nextSeq: nextSeq + 1,
    });
  },

  setActiveObserver: (id) => {
    if (!get().observers.some((o) => o.id === id)) return;
    set({ activeId: id });
    persist(get());
  },

  deleteObserver: (id) => {
    const { observers, activeId } = get();
    const nextObservers = observers.filter((o) => o.id !== id);
    let nextActive = activeId;
    if (activeId === id) {
      nextActive = nextObservers[0]?.id ?? null;
    }
    set({ observers: nextObservers, activeId: nextActive });
    persist({ ...get(), observers: nextObservers, activeId: nextActive });
  },

  renameObserver: (id, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const nextObservers = get().observers.map((o) =>
      o.id === id ? { ...o, name: trimmed } : o
    );
    set({ observers: nextObservers });
    persist({ ...get(), observers: nextObservers });
  },

  startAzimuth: (observerId) => {
    const observer = get().observers.find((o) => o.id === observerId);
    if (!observer) return;
    // Wyznaczanie azymutu wykonuje się poza trybem ostrzału.
    useFireModeStore.getState().exit();
    // Jeśli azymut był już zapisany — edycja startuje od niego.
    set({
      azimuthMode: {
        observerId,
        manualDeg:
          typeof observer.azimuthDeg === 'number'
            ? observer.azimuthDeg
            : null,
        manualDistanceM:
          typeof observer.distanceM === 'number'
            ? observer.distanceM
            : null,
        anchorToObserver: false,
      },
      pendingAdd: false,
      activeId: observerId,
    });
    persist(get());
  },

  setManualAzimuth: (deg) => {
    const mode = get().azimuthMode;
    if (!mode) return;
    const manualDeg =
      deg !== null && Number.isFinite(deg)
        ? ((deg % 360) + 360) % 360
        : null;
    set({ azimuthMode: { ...mode, manualDeg } });
  },

  setManualDistance: (distanceM) => {
    const mode = get().azimuthMode;
    if (!mode) return;
    const manualDistanceM =
      distanceM !== null && Number.isFinite(distanceM) && distanceM >= 0
        ? Math.round(distanceM)
        : null;
    set({ azimuthMode: { ...mode, manualDistanceM } });
  },

  setAnchorToObserver: (enabled) => {
    const mode = get().azimuthMode;
    if (!mode) return;
    set({
      azimuthMode: { ...mode, anchorToObserver: Boolean(enabled) },
    });
  },

  confirmAzimuth: (observerId, azimuthDeg, distanceM) => {
    const normalized = ((azimuthDeg % 360) + 360) % 360;
    const nextObservers = get().observers.map((o) =>
      o.id === observerId
        ? { ...o, azimuthDeg: normalized, distanceM }
        : o
    );
    set({ observers: nextObservers, azimuthMode: null });
    persist({ ...get(), observers: nextObservers });
  },

  cancelAzimuth: () => set({ azimuthMode: null }),
}));

registerSessionParticipant('observers', () => {
  useObserversStore.setState({
    ...loadPersisted(),
    pendingAdd: false,
    azimuthMode: null,
  });
});
