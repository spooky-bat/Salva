import { create } from 'zustand';
import type { Map as MapLibreMap } from 'maplibre-gl';

export interface MapPoint {
  lat: number;
  lon: number;
}

export type PickMode = 'tap' | 'center';

export interface PickMeta {
  /** Podpowiedź pokazywana nad mapą na czas wskazywania. */
  hint?: string;
  /** Wywoływane przy anulowaniu wskazywania z poziomu shella. */
  onCancel?: () => void;
  /**
   * Sposób wskazania: `tap` (domyślnie) — dotknięcie mapy wywołuje handler;
   * `center` — celownik w środku widoku, mapę przesuwa się pod spodem,
   * a wybór zatwierdza się przyciskiem (handler dostaje środek mapy).
   */
  mode?: PickMode;
  /**
   * Tylko tryb `center`: sprawdza, czy środek mapy (lat, lon) jest dozwolony.
   * Gdy zwróci `false`, celownik sygnalizuje wyjście poza obszar, a zatwierdzenie
   * jest odrzucane bez wywołania handlera.
   */
  validateCenter?: (lat: number, lon: number) => boolean;
  /** Tryb trwały: po zatwierdzeniu wskazywanie zostaje aktywne (celownik nie znika). */
  stayActive?: boolean;
  /** Czy pokazywać domyślny pasek wskazywania (PickBanner); domyślnie tak. */
  showBanner?: boolean;
}

type PickHandler = (
  lat: number,
  lon: number,
  elevM: number | null
) => boolean | void;

interface PickRegistration extends PickMeta {
  handler: PickHandler;
}

interface MapRuntimeState {
  map: MapLibreMap | null;
  ready: boolean;
  center: MapPoint | null;
  centerElevM: number | null;
  /** Obrót mapy w stopniach (0 = północ u góry). */
  bearing: number;
  activePickId: string | null;
  activePickHint: string | null;
  activePickMode: PickMode | null;
  /** Czy środek widoku jest dozwolony w aktywnym trybie `center` (walidacja modułu). */
  activePickValid: boolean;
  /** Licznik odrzuconych prób zatwierdzenia (do animacji celownika). */
  activePickRejectTick: number;
  /** Czy aktywny tryb wskazywania jest trwały (nie zamyka się po zatwierdzeniu). */
  activePickStayActive: boolean;
  /** Czy pokazywać PickBanner dla aktywnego wskazywania. */
  activePickShowBanner: boolean;
  /** Trwały pick chwilowo zastąpiony przez inny (np. mock GPS) — do przywrócenia po zakończeniu. */
  suspendedPickId: string | null;
}

export const useMapRuntime = create<MapRuntimeState>(() => ({
  map: null,
  ready: false,
  center: null,
  centerElevM: null,
  bearing: 0,
  activePickId: null,
  activePickHint: null,
  activePickMode: null,
  activePickValid: true,
  activePickRejectTick: 0,
  activePickStayActive: false,
  activePickShowBanner: true,
  suspendedPickId: null,
}));

const pickHandlers = new Map<string, PickRegistration>();

function activationState(
  id: string,
  registration: PickRegistration,
  suspendedPickId: string | null
) {
  const map = useMapRuntime.getState().map;
  const center = map
    ? { lat: map.getCenter().lat, lon: map.getCenter().lng }
    : useMapRuntime.getState().center;
  const mode = registration.mode ?? 'tap';
  const valid =
    mode === 'center' && center
      ? evaluateCenterValidity(registration, center.lat, center.lon)
      : true;
  return {
    activePickId: id,
    activePickHint: registration.hint ?? null,
    activePickMode: mode,
    activePickValid: valid,
    activePickRejectTick: 0,
    activePickStayActive: Boolean(registration.stayActive),
    activePickShowBanner: registration.showBanner !== false,
    suspendedPickId,
  };
}

/**
 * Kończy aktywne wskazywanie; jeśli w tle był zawieszony trwały pick
 * (np. celownik Ostrzału podczas ręcznego ustawiania pozycji), przywraca go.
 */
function deactivateActivePick(): void {
  const { suspendedPickId } = useMapRuntime.getState();
  const suspended = suspendedPickId
    ? pickHandlers.get(suspendedPickId)
    : undefined;
  if (suspendedPickId && suspended && suspended.stayActive) {
    useMapRuntime.setState(activationState(suspendedPickId, suspended, null));
    return;
  }
  useMapRuntime.setState({
    activePickId: null,
    activePickHint: null,
    activePickMode: null,
    activePickValid: true,
    activePickRejectTick: 0,
    activePickStayActive: false,
    activePickShowBanner: true,
    suspendedPickId: null,
  });
}

function evaluateCenterValidity(
  registration: PickRegistration | undefined,
  lat: number,
  lon: number
): boolean {
  if (
    !registration ||
    registration.mode !== 'center' ||
    !registration.validateCenter
  ) {
    return true;
  }
  try {
    return registration.validateCenter(lat, lon);
  } catch {
    return true;
  }
}

export function setMapInstance(map: MapLibreMap | null): void {
  useMapRuntime.setState({ map, ready: false });
}

export function setMapReady(ready: boolean): void {
  useMapRuntime.setState({ ready });
}

export function setMapBearing(bearing: number): void {
  if (!Number.isFinite(bearing)) return;
  useMapRuntime.setState({ bearing });
}

export function setMapCenter(
  lat: number,
  lon: number,
  elevM: number | null
): void {
  useMapRuntime.setState({ center: { lat, lon }, centerElevM: elevM });
  const { activePickId, activePickMode, activePickValid } =
    useMapRuntime.getState();
  if (!activePickId || activePickMode !== 'center') return;
  const valid = evaluateCenterValidity(
    pickHandlers.get(activePickId),
    lat,
    lon
  );
  if (valid !== activePickValid) {
    useMapRuntime.setState({ activePickValid: valid });
  }
}

export function setPickHandler(
  id: string,
  handler: PickHandler,
  meta: PickMeta = {}
): void {
  const mode = meta.mode ?? 'tap';
  const registration: PickRegistration = {
    handler,
    hint: meta.hint,
    onCancel: meta.onCancel,
    mode,
    validateCenter: meta.validateCenter,
    stayActive: meta.stayActive,
    showBanner: meta.showBanner,
  };
  const current = useMapRuntime.getState();
  let suspendedPickId = current.suspendedPickId;
  if (current.activePickId && current.activePickId !== id) {
    const previous = pickHandlers.get(current.activePickId);
    // Trwały tryb (np. Ostrzał) chowamy w tle, żeby wrócił po zakończeniu picka.
    if (previous?.stayActive) suspendedPickId = current.activePickId;
  }
  pickHandlers.set(id, registration);
  useMapRuntime.setState(activationState(id, registration, suspendedPickId));
}

export function clearPickHandler(id: string): void {
  if (!pickHandlers.has(id)) return;
  pickHandlers.delete(id);
  const state = useMapRuntime.getState();
  if (state.activePickId === id) {
    deactivateActivePick();
  } else if (state.suspendedPickId === id) {
    useMapRuntime.setState({ suspendedPickId: null });
  }
}

/** Handler dotykowy — zwracany tylko w trybie `tap` (w trybie `center` dotknięcie nie wybiera). */
export function getActivePickHandler(): PickHandler | null {
  const { activePickId, activePickMode } = useMapRuntime.getState();
  if (!activePickId || activePickMode !== 'tap') return null;
  return pickHandlers.get(activePickId)?.handler ?? null;
}

/** Zatwierdza wskazanie środkiem widoku (tryb `center`). */
export function confirmActivePick(): void {
  const { activePickId, activePickMode, map } = useMapRuntime.getState();
  if (!activePickId || activePickMode !== 'center' || !map) return;
  const registration = pickHandlers.get(activePickId);
  if (!registration) return;
  const center = map.getCenter();
  const lat = center.lat;
  const lon = center.lng;

  // Poza dozwolonym obszarem: nie wybieraj, zostaw tryb i zamigocz celownikiem.
  if (
    registration.mode === 'center' &&
    !evaluateCenterValidity(registration, lat, lon)
  ) {
    useMapRuntime.setState((s) => ({
      activePickValid: false,
      activePickRejectTick: s.activePickRejectTick + 1,
    }));
    return;
  }

  const elevM = queryElevation(map, lat, lon);
  const result = registration.handler(lat, lon, elevM);
  if (result === false) {
    useMapRuntime.setState((s) => ({
      activePickValid: false,
      activePickRejectTick: s.activePickRejectTick + 1,
    }));
    return;
  }
  if (registration.stayActive && pickHandlers.has(activePickId)) {
    // Tryb trwały (np. Ostrzał): celownik i wskazywanie zostają aktywne.
    useMapRuntime.setState({
      activePickValid: evaluateCenterValidity(registration, lat, lon),
    });
    return;
  }
  pickHandlers.delete(activePickId);
  deactivateActivePick();
}

/** Anuluje aktywne wskazywanie (przycisk „Anuluj” nad mapą). */
export function cancelActivePick(): void {
  const { activePickId } = useMapRuntime.getState();
  if (!activePickId) return;
  const registration = pickHandlers.get(activePickId);
  pickHandlers.delete(activePickId);
  deactivateActivePick();
  registration?.onCancel?.();
}

export function queryElevation(
  map: MapLibreMap | null,
  lat: number,
  lon: number
): number | null {
  if (!map) return null;
  try {
    const value = map.queryTerrainElevation([lon, lat]);
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}
