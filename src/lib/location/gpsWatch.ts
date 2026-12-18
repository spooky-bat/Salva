import { platform } from '@/lib/platform';
import { useLocationStore } from '@/lib/contracts/location';

/**
 * Neutralny bootstrap nasłuchu GPS (niezależny od modułu lokalizacji).
 * Uruchamiany raz z shella; reaguje na włączanie/wyłączanie lokalizacji
 * w kontrakcie i zapisuje odczyty do `useLocationStore`.
 * Gdy aktywna jest ręczna lokalizacja (mock), odczyty GPS są ignorowane
 * przez kontrakt — mock pozostaje źródłem pozycji.
 */
export function startGpsWatch(): () => void {
  let stopWatch: (() => void) | null = null;

  const sync = () => {
    stopWatch?.();
    stopWatch = null;
    const store = useLocationStore.getState();
    if (!store.enabled) {
      store.markOff();
      return;
    }
    store.markConnecting();
    stopWatch = platform.geo.watch(
      (fix) => useLocationStore.getState().applyFix(fix),
      (reason) => useLocationStore.getState().applyError(reason)
    );
  };

  sync();

  const unsubscribe = useLocationStore.subscribe((state, prev) => {
    if (state.enabled !== prev.enabled) sync();
  });

  return () => {
    unsubscribe();
    stopWatch?.();
    stopWatch = null;
  };
}
