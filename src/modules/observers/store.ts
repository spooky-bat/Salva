import { create } from 'zustand';
import { loadStored, saveStored } from '@/lib/persist';
import { useFireModeStore } from '@/lib/contracts/fireMode';

export interface Observer {
  id: string;
  lat: number;
  lon: number;
  /** Globalny numer porządkowy (domyślna etykieta „Obserwator N”). */
  seq: number;
  /** Opcjonalna nazwa nadana przez użytkownika. */
  name?: string;
}

interface PersistedObservers {
  observers: Observer[];
  activeId: string | null;
  nextSeq: number;
}

interface ObserversState extends PersistedObservers {
  /** Trwa wskazywanie pozycji nowego obserwatora kursorem (środek mapy). */
  pendingAdd: boolean;
  startAddObserver: () => void;
  cancelAddObserver: () => void;
  addObserver: (lat: number, lon: number) => void;
  setActiveObserver: (id: string) => void;
  deleteObserver: (id: string) => void;
  renameObserver: (id: string, name: string) => void;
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
  saveStored<PersistedObservers>(STORAGE_KEY, {
    observers: state.observers,
    activeId: state.activeId,
    nextSeq: state.nextSeq,
  });
}

const persisted = normalizePersisted(
  loadStored<PersistedObservers | null>(STORAGE_KEY, null)
);

export const useObserversStore = create<ObserversState>((set, get) => ({
  ...persisted,
  pendingAdd: false,

  startAddObserver: () => {
    // Dodawanie obserwatora wykonuje się poza trybem ostrzału.
    useFireModeStore.getState().exit();
    set({ pendingAdd: true });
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
}));
