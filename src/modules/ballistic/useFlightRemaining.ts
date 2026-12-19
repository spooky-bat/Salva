import { useEffect, useState } from 'react';
import { platform } from '@/lib/platform';
import { useBallisticStore } from './store';

/**
 * Zwraca pozostały czas do najbliższego uderzenia w ms (odświeżany ~10 razy
 * na sekundę) albo null, gdy żaden pocisk nie leci. Używane do odliczania
 * w panelu i na mapie (przy kilku pociskach w locie pokazuje najbliższe uderzenie).
 */
export function useFlightRemainingMs(): number | null {
  const flights = useBallisticStore((s) => s.flights);
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (flights.length === 0) {
      setRemaining(null);
      return;
    }
    const update = () => {
      const now = platform.clock.now();
      const next = Math.min(
        ...flights.map((flight) =>
          Math.max(0, flight.startedAt + flight.durationMs - now)
        )
      );
      setRemaining(next);
    };
    update();
    const timer = window.setInterval(update, 100);
    return () => window.clearInterval(timer);
  }, [flights]);

  return flights.length > 0 ? remaining : null;
}

/**
 * Czy trwa przerwa między strzałami (cooldown) — reaktywnie wyłącza się po
 * upływie `fireCooldownUntil`. Używane do blokady przycisku „Ostrzał”.
 */
export function useFireCooldownActive(fireCooldownUntil: number): boolean {
  const [active, setActive] = useState(
    () => fireCooldownUntil > platform.clock.now()
  );

  useEffect(() => {
    const now = platform.clock.now();
    if (fireCooldownUntil <= now) {
      setActive(false);
      return;
    }
    setActive(true);
    const timer = window.setTimeout(
      () => setActive(false),
      Math.max(0, fireCooldownUntil - now)
    );
    return () => window.clearTimeout(timer);
  }, [fireCooldownUntil]);

  return active;
}
