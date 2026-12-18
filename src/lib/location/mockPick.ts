import { useLocationStore } from '@/lib/contracts/location';
import { setPickHandler } from '@/lib/map/runtime';

/**
 * Wspólny tryb wskazania ręcznej lokalizacji (mock GPS) na mapie.
 * Używa tego samego celownika ekranowego co oznaczanie celu (tryb `center`):
 * mapę przesuwa się pod celownikiem, a wybór zatwierdza się w PickBanner
 * („Zatwierdź”) lub anuluje („Anuluj”). Potwierdzenie obsługuje runtime,
 * który przywraca ewentualny zawieszony trwały pick (np. Ostrzał).
 */
export function startMockLocationPick(id: string, hint: string): void {
  setPickHandler(
    id,
    (lat, lon, elevM) => {
      useLocationStore.getState().setMockPosition(lat, lon, elevM);
    },
    { hint, mode: 'center' }
  );
}
