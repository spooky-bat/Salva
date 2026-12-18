import { useLocationStore } from '@/lib/contracts/location';
import { clearPickHandler, setPickHandler } from '@/lib/map/runtime';

/**
 * Wspólny tryb wskazania ręcznej lokalizacji (mock GPS) na mapie.
 * Dotknięcie mapy ustawia pozycję w kontrakcie lokalizacji i kończy wskazywanie.
 * Używany z opcji deweloperskich oraz z panelu Ostrzał (brak pozycji GPS).
 */
export function startMockLocationPick(id: string, hint: string): void {
  setPickHandler(
    id,
    (lat, lon, elevM) => {
      useLocationStore.getState().setMockPosition(lat, lon, elevM);
      clearPickHandler(id);
    },
    { hint }
  );
}
