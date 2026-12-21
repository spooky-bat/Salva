import { create } from 'zustand';
import {
  getMapCenter,
  queryElevationAt,
  type MapAnchor,
} from '@/lib/map/api';

/**
 * Wspólny kontrakt kursora (celownika) — kursor jest zawsze widoczny na mapie
 * i jest jedynym sposobem wskazywania punktów w aplikacji. Moduły nie
 * rejestrują własnych handlerów kliknięcia/tapnięcia mapy; mogą jedynie
 * otworzyć sesję kursora (środek widoku) z walidacją i akcjami.
 */
export type CursorHandler = (
  lat: number,
  lon: number,
  elevM: number | null
) => boolean | void;

export interface CursorSessionMeta {
  /** Podpowiedź wyświetlana przy kursorze na czas sesji. */
  hint?: string;
  /** Wywoływane przy anulowaniu sesji (przycisk „Anuluj”). */
  onCancel?: () => void;
  /** Sesja trwała: po zatwierdzeniu kursor zostaje w tej sesji (np. Ostrzał). */
  stayActive?: boolean;
  /** Czy pokazywać pasek akcji (podpowiedź + Zatwierdź/Anuluj); domyślnie tak. */
  showBanner?: boolean;
  /** Walidacja środka mapy (np. zasięg Ostrzału); false = kursor czerwony. */
  validateCenter?: (lat: number, lon: number) => boolean;
}

interface CursorRegistration extends CursorSessionMeta {
  handler: CursorHandler;
}

interface CursorStoreState {
  /** Aktywna sesja kursora (null = kursor w stanie spoczynku, nadal widoczny). */
  activeId: string | null;
  hint: string | null;
  valid: boolean;
  rejectTick: number;
  stayActive: boolean;
  showBanner: boolean;
  /** Trwała sesja zawieszona na czas chwilowej sesji (np. Ostrzał vs mock GPS). */
  suspendedId: string | null;
  /** Nadpisanie azymutu głównej skali (np. azymut obserwacji w trakcie rysowania), stopnie. */
  azimuthOverrideDeg: number | null;
  /** Kotwica mapy nadpisująca kotwicę lokalizacji (np. celowanie z obserwatora). */
  anchorOverride: MapAnchor | null;
}

export const useCursorStore = create<CursorStoreState>(() => ({
  activeId: null,
  hint: null,
  valid: true,
  rejectTick: 0,
  stayActive: false,
  showBanner: true,
  suspendedId: null,
  azimuthOverrideDeg: null,
  anchorOverride: null,
}));

/** Ustawia (lub czyści) kotwicę mapy nadpisującą kotwicę lokalizacji. */
export function setCursorAnchorOverride(anchor: MapAnchor | null): void {
  useCursorStore.setState({ anchorOverride: anchor });
}

/** Ustawia (lub czyści) azymut pokazywany przez główną skalę kursora. */
export function setCursorAzimuthOverride(deg: number | null): void {
  useCursorStore.setState({
    azimuthOverrideDeg:
      deg !== null && Number.isFinite(deg) ? ((deg % 360) + 360) % 360 : null,
  });
}

const sessions = new Map<string, CursorRegistration>();

function evaluateValidity(
  registration: CursorRegistration | undefined,
  lat: number,
  lon: number
): boolean {
  if (!registration?.validateCenter) return true;
  try {
    return registration.validateCenter(lat, lon);
  } catch {
    return true;
  }
}

function activationState(
  id: string,
  registration: CursorRegistration,
  suspendedId: string | null
): Partial<CursorStoreState> {
  const center = getMapCenter();
  const valid = center
    ? evaluateValidity(registration, center.lat, center.lon)
    : true;
  return {
    activeId: id,
    hint: registration.hint ?? null,
    valid,
    rejectTick: 0,
    stayActive: Boolean(registration.stayActive),
    showBanner: registration.showBanner !== false,
    suspendedId,
  };
}

function deactivate(): void {
  const { suspendedId } = useCursorStore.getState();
  const suspended = suspendedId ? sessions.get(suspendedId) : undefined;
  if (suspendedId && suspended && suspended.stayActive) {
    useCursorStore.setState(activationState(suspendedId, suspended, null));
    return;
  }
  useCursorStore.setState({
    activeId: null,
    hint: null,
    valid: true,
    rejectTick: 0,
    stayActive: false,
    showBanner: true,
    suspendedId: null,
  });
}

/** Otwiera (lub zastępuje) sesję kursora dla modułu. */
export function setCursorSession(
  id: string,
  handler: CursorHandler,
  meta: CursorSessionMeta = {}
): void {
  const registration: CursorRegistration = { handler, ...meta };
  const current = useCursorStore.getState();
  let suspendedId = current.suspendedId;
  if (current.activeId && current.activeId !== id) {
    const previous = sessions.get(current.activeId);
    if (previous?.stayActive) suspendedId = current.activeId;
  }
  sessions.set(id, registration);
  useCursorStore.setState(activationState(id, registration, suspendedId));
}

/** Kończy sesję kursora modułu i przywraca ewentualną sesję trwałą. */
export function clearCursorSession(id: string): void {
  if (!sessions.has(id)) return;
  sessions.delete(id);
  const state = useCursorStore.getState();
  if (state.activeId === id) {
    deactivate();
  } else if (state.suspendedId === id) {
    useCursorStore.setState({ suspendedId: null });
  }
}

/** Aktualizuje ważność kursora po przesunięciu mapy (środek widoku). */
export function refreshCursorValidity(lat: number, lon: number): void {
  const { activeId, valid } = useCursorStore.getState();
  if (!activeId) return;
  const registration = sessions.get(activeId);
  if (!registration) return;
  const next = evaluateValidity(registration, lat, lon);
  if (next !== valid) useCursorStore.setState({ valid: next });
}

/** Zatwierdza wybór kursorem (środek mapy). */
export function confirmCursor(): void {
  const { activeId } = useCursorStore.getState();
  const center = getMapCenter();
  if (!activeId || !center) return;
  const registration = sessions.get(activeId);
  if (!registration) return;

  const { lat, lon } = center;
  if (!evaluateValidity(registration, lat, lon)) {
    useCursorStore.setState((s) => ({
      valid: false,
      rejectTick: s.rejectTick + 1,
    }));
    return;
  }

  let elevM: number | null = null;
  try {
    elevM = queryElevationAt(lat, lon);
  } catch {
    elevM = null;
  }

  const result = registration.handler(lat, lon, elevM);
  if (result === false) {
    useCursorStore.setState((s) => ({
      valid: false,
      rejectTick: s.rejectTick + 1,
    }));
    return;
  }
  if (registration.stayActive && sessions.has(activeId)) {
    useCursorStore.setState({ valid: evaluateValidity(registration, lat, lon) });
    return;
  }
  sessions.delete(activeId);
  deactivate();
}

/** Anuluje aktywną sesję kursora (przycisk „Anuluj”). */
export function cancelCursor(): void {
  const { activeId } = useCursorStore.getState();
  if (!activeId) return;
  const registration = sessions.get(activeId);
  sessions.delete(activeId);
  deactivate();
  registration?.onCancel?.();
}
