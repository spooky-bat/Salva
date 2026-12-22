import { create } from 'zustand';
import { loadStored, saveStored } from '@/lib/persist';
import { platform } from '@/lib/platform';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import { cancelCursor } from '@/lib/contracts/cursor';
import { resetMapView } from '@/lib/map/api';

/**
 * Kontrakt sesji strzelania (misji).
 *
 * Każda sesja ma własny zestaw danych misji (obszary ostrzału, obserwatorzy,
 * warstwy GeoJSON, cel i historia salw, konfiguracja i dziennik wysyłki).
 * Ustawienia globalne (wygląd, siatki, lokalizacja, cache map offline)
 * pozostają wspólne. Dane modułów są zapisywane pod kluczami z aktywnym
 * `sessionId` (`salva.session.<id>.<klucz>`), więc zamknięcie aplikacji
 * zachowuje stan każdej archiwalnej sesji.
 *
 * Moduły posiadające dane misji rejestrują się przez
 * `registerSessionParticipant` — przy zmianie sesji ich store przeładowuje
 * dane nowej sesji (lub wartości domyślne dla pustej misji).
 */

export interface SessionMeta {
  id: string;
  number: number;
  createdAt: number;
}

interface PersistedSessions {
  activeId: string;
  nextNumber: number;
  sessions: SessionMeta[];
}

const STORAGE_KEY = 'salva.sessions.v1';

function createInitial(): PersistedSessions {
  const now = platform.clock.now();
  return {
    activeId: 'session-1',
    nextNumber: 2,
    sessions: [{ id: 'session-1', number: 1, createdAt: now }],
  };
}

function normalize(raw: unknown): PersistedSessions {
  const fallback = createInitial();
  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as Partial<PersistedSessions>;
  const sessions: SessionMeta[] = Array.isArray(data.sessions)
    ? data.sessions
        .filter(
          (item): item is SessionMeta =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            item.id.length > 0 &&
            typeof item.number === 'number' &&
            Number.isFinite(item.number) &&
            item.number > 0
        )
        .map((item) => ({
          id: item.id,
          number: Math.floor(item.number),
          createdAt:
            typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
              ? item.createdAt
              : Date.now(),
        }))
    : [];
  if (sessions.length === 0) return fallback;
  const activeId =
    typeof data.activeId === 'string' &&
    sessions.some((s) => s.id === data.activeId)
      ? data.activeId
      : sessions[0].id;
  const maxNumber = sessions.reduce((m, s) => Math.max(m, s.number), 0);
  const nextNumber =
    typeof data.nextNumber === 'number' &&
    Number.isFinite(data.nextNumber) &&
    data.nextNumber > maxNumber
      ? Math.floor(data.nextNumber)
      : maxNumber + 1;
  return { activeId, nextNumber, sessions };
}

const persisted = normalize(loadStored<unknown>(STORAGE_KEY, null));
// Utrwala początkową sesję (stała data utworzenia) już przy pierwszym starcie.
saveStored(STORAGE_KEY, persisted);

interface SessionsState extends PersistedSessions {
  startNewSession: () => string;
  switchSession: (id: string) => void;
}

type ResetHandler = () => void;
const participants = new Map<string, ResetHandler>();

/** Rejestruje moduł, którego dane mają być przeładowane przy zmianie sesji. */
export function registerSessionParticipant(
  id: string,
  reset: ResetHandler
): void {
  participants.set(id, reset);
}

export function getActiveSessionId(): string {
  return useSessionsStore.getState().activeId;
}

/** Klucz magazynu danych misji dla aktywnej sesji (na bazie klucza modułu). */
export function sessionScopedKey(baseKey: string): string {
  const id = getActiveSessionId();
  return `salva.session.${id}.${baseKey.replace(/^salva\./, '')}`;
}

/**
 * Odczyt danych misji z aktywnej sesji. Przy pierwszym uruchomieniu po
 * aktualizacji dane z klucza globalnego są migrowane do sesji nr 1.
 */
export function loadSessionStored<T>(baseKey: string, fallback: T): T {
  const activeId = getActiveSessionId();
  const scopedKey = sessionScopedKey(baseKey);
  const scoped = loadStored<T | undefined>(scopedKey, undefined);
  if (scoped !== undefined) return scoped;

  const active = useSessionsStore
    .getState()
    .sessions.find((s) => s.id === activeId);
  if (active?.number === 1) {
    const legacy = loadStored<T | undefined>(baseKey, undefined);
    if (legacy !== undefined) {
      saveStored(scopedKey, legacy);
      return legacy;
    }
  }
  return fallback;
}

export function saveSessionStored<T>(baseKey: string, value: T): void {
  saveStored(sessionScopedKey(baseKey), value);
}

function applyTransition(
  set: (partial: Partial<SessionsState>) => void,
  next: PersistedSessions
): void {
  // Zamykamy aktywny tryb/kursor jeszcze w starej sesji, żeby ewentualne
  // callbacki anulowania nie zapisały stanu do nowej sesji.
  useFireModeStore.getState().exit();
  cancelCursor();

  set(next);
  saveStored(STORAGE_KEY, next);

  for (const reset of participants.values()) {
    try {
      reset();
    } catch {
      // Błąd jednego modułu nie może zablokować zmiany sesji.
    }
  }

  resetMapView();
}

export const useSessionsStore = create<SessionsState>((set, get) => ({
  ...persisted,

  startNewSession: () => {
    const state = get();
    const number = state.nextNumber;
    const session: SessionMeta = {
      id: `session-${number}`,
      number,
      createdAt: platform.clock.now(),
    };
    applyTransition(set, {
      activeId: session.id,
      nextNumber: number + 1,
      sessions: [...state.sessions, session],
    });
    return session.id;
  },

  switchSession: (id) => {
    const state = get();
    if (id === state.activeId) return;
    if (!state.sessions.some((s) => s.id === id)) return;
    applyTransition(set, { ...state, activeId: id });
  },
}));
