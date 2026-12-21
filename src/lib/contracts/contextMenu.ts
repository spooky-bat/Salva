import { create } from 'zustand';

export interface ContextMenuTarget {
  /** Pozycja ekranowa kliknięcia (px) w układzie okna. */
  x: number;
  y: number;
  lat?: number;
  lon?: number;
  /** Wymuś indeksy slotów W1/W2 (podgląd z opcji deweloperskich). */
  forceIndices?: boolean;
  /** Identyfikator obserwatora pod celownikiem (menu kontekstowe obserwatora). */
  observerId?: string;
  /** Tryb wyznaczania azymutu obserwatora — menu przełączania trybu celowania. */
  azimuthObserverId?: string;
  /** Czy w trybie azymutu włączona jest kotwica celowania w obserwatorze. */
  azimuthAnchorActive?: boolean;
}

export interface ObserverAzimuthMenuInfo {
  observerId: string;
  anchorToObserver: boolean;
}

type ObserverAzimuthMenuProbe = () => ObserverAzimuthMenuInfo | null;
type ObserverAnchorHandler = (enabled: boolean) => void;

let observerAzimuthMenuProbe: ObserverAzimuthMenuProbe | null = null;
let observerAnchorHandler: ObserverAnchorHandler | null = null;

export function setObserverAzimuthMenuProbe(
  probe: ObserverAzimuthMenuProbe | null
): void {
  observerAzimuthMenuProbe = probe;
}

export function getObserverAzimuthMenuInfo(): ObserverAzimuthMenuInfo | null {
  return observerAzimuthMenuProbe?.() ?? null;
}

export function setObserverAnchorHandler(
  handler: ObserverAnchorHandler | null
): void {
  observerAnchorHandler = handler;
}

export function requestSetObserverAnchor(enabled: boolean): void {
  observerAnchorHandler?.(enabled);
}

export interface CursorObserverInfo {
  id: string;
  name?: string;
}

type ObserverProbe = () => CursorObserverInfo | null;
type ObserverAzimuthHandler = (observerId: string) => void;

let observerProbe: ObserverProbe | null = null;
let observerAzimuthHandler: ObserverAzimuthHandler | null = null;

/** Rejestruje sprawdzanie, czy celownik (środek mapy) jest nad obserwatorem. */
export function setCursorObserverProbe(probe: ObserverProbe | null): void {
  observerProbe = probe;
}

export function getCursorObserver(): CursorObserverInfo | null {
  return observerProbe?.() ?? null;
}

/** Rejestruje akcję „Azymut obserwacji” (obsługiwaną przez moduł obserwatorów). */
export function setObserverAzimuthHandler(
  handler: ObserverAzimuthHandler | null
): void {
  observerAzimuthHandler = handler;
}

export function requestObserverAzimuth(observerId: string): void {
  observerAzimuthHandler?.(observerId);
}

interface ContextMenuState {
  target: ContextMenuTarget | null;
  openAt: (target: ContextMenuTarget) => void;
  close: () => void;
}

/**
 * Wspólny stan menu kontekstowego (otwierane prawym przyciskiem na mapie
 * lub obiekcie mapowym). Stan ulotny — niezapisywany.
 */
export const useContextMenuStore = create<ContextMenuState>((set) => ({
  target: null,
  openAt: (target) => set({ target }),
  close: () => set({ target: null }),
}));

export function openContextMenu(target: ContextMenuTarget): void {
  useContextMenuStore.getState().openAt(target);
}
