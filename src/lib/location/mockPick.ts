import { useLocationStore } from '@/lib/contracts/location';
import { setCursorSession } from '@/lib/contracts/cursor';

/**
 * Wskazanie ręcznej lokalizacji (mock GPS) kursorem na mapie: mapę przesuwa
 * się pod celownikiem, a wybór zatwierdza się w pasku kursora („Zatwierdź”)
 * lub anuluje („Anuluj”). Kontrakt kursora przywraca ewentualną zawieszoną
 * sesję trwałą (np. Ostrzał).
 */
export function startMockLocationPick(id: string, hint: string): void {
  setCursorSession(
    id,
    (lat, lon, elevM) => {
      useLocationStore.getState().setMockPosition(lat, lon, elevM);
    },
    { hint }
  );
}
