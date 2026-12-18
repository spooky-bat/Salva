import { useEffect, useState } from 'react';
import { platform } from '@/lib/platform';
import { useBallisticStore } from './store';

/**
 * Zwraca pozostały czas lotu pocisku w ms (odświeżany ~10 razy na sekundę)
 * albo null, gdy pocisk nie leci. Używane do odliczania w panelu i na mapie.
 */
export function useFlightRemainingMs(): number | null {
  const flight = useBallisticStore((s) => s.flight);
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!flight) {
      setRemaining(null);
      return;
    }
    const update = () => {
      setRemaining(
        Math.max(0, flight.startedAt + flight.durationMs - platform.clock.now())
      );
    };
    update();
    const timer = window.setInterval(update, 100);
    return () => window.clearInterval(timer);
  }, [flight]);

  return flight ? remaining : null;
}
