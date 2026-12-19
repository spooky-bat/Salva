import type { MessageKey } from '@/lib/i18n';
import {
  azimuthDeg,
  destinationPoint,
  distanceM,
  type LatLon,
} from '@/lib/geo/geometry';

/**
 * Rodzaje wsparcia ogniowego (środek ogniowy). Każdy typ opisuje JEDNA
 * definicja w jednolitym formacie (sekcje: range / dispersion / flight / limits).
 * Wartości są roboczymi założeniami symulacji — konfigurowalne w jednym miejscu.
 */
export const FIRE_SUPPORT_ORDER = [
  'mortar',
  'artillery',
  'rocket',
  'cruise',
] as const;

export type FireSupportId = (typeof FIRE_SUPPORT_ORDER)[number];

/**
 * Falisty tor lotu w poziomie (dla rakiet manewrujących): poprzeczne odchylenie
 * od prostej stanowisko→cel jako fala `sin(π·p) · sin(2π·waves·p + phase)`.
 */
export interface RouteWave {
  /** Maksymalne poprzeczne odchylenie jako ułamek długości trasy (np. 0.12 = 12%). */
  lateralAmplitudeFraction: number;
  /** Liczba pełnych fal wzdłuż trasy (np. 1.25 → 2–3 zakręty). */
  waves: number;
  /** Przesunięcie fazy fali w radianach (0 dla bazowego profilu). */
  phase?: number;
}

export type RangeStatus = 'too-close' | 'in-range' | 'too-far';

/** Zasięgi środka ogniowego (m). */
export interface FireSupportRange {
  /** Minimalny zasięg (m). */
  minM: number;
  /** Zasięg optymalny (m) — informacyjnie / pod przyszłe parametry salwy. */
  optimalM: number;
  /** Maksymalny zasięg (m). */
  maxM: number;
}

/** Rozrzut: promień obszaru celowania = odległość do celu × fraction. */
export interface FireSupportDispersion {
  /** Ułamek odległości (np. 0.035 = 3,5%). */
  fraction: number;
}

/** Wizualny lot pocisku (animacja) — założenia symulacyjne, nie fizyka. */
export interface FireSupportFlight {
  /** Czas lotu przy minimalnym zasięgu (ms). */
  minMs: number;
  /** Czas lotu przy maksymalnym zasięgu (ms). */
  maxMs: number;
  /**
   * Kształt łuku: wykładnik `p` we wzorze `h(t) = H · (4·t·(1−t))^p`.
   * `p = 1` → parabola; `p < 1` → spłaszczony szczyt + stromy wzlot i opadanie.
   */
  arcExponent: number;
  /** Opcjonalny falisty tor poziomy; brak = prosta stanowisko→cel. */
  route?: RouteWave;
}

/**
 * Limity środka ogniowego (zapisane w profilu; egzekwowane per typ po podpięciu
 * w store — do tego czasu obowiązują globalne stałe w `store.ts`).
 */
export interface FireSupportLimits {
  /** Maksymalny ROF: strzały na minutę. */
  maxRatePerMinute: number;
  /** Jednostka ognia na salwę: liczba pocisków przypadająca na salwę. */
  salvoUnit: number;
  /** Maksymalny limit amunicji (liczba pocisków). */
  maxAmmo: number;
}

/** Jednolita definicja typu artylerii / środka ogniowego. */
export interface FireSupportProfile {
  id: FireSupportId;
  labelKey: MessageKey;
  range: FireSupportRange;
  dispersion: FireSupportDispersion;
  flight: FireSupportFlight;
  limits: FireSupportLimits;
}

/** Waliduje jednolitą definicję profilu (błąd konfiguracji = wyjątek przy starcie). */
export function defineFireSupport(profile: FireSupportProfile): FireSupportProfile {
  const { range, dispersion, flight, limits } = profile;
  const fail = (message: string): never => {
    throw new Error(`Nieprawidłowy profil środka ogniowego "${profile.id}": ${message}`);
  };
  if (!(range.minM > 0)) fail('range.minM musi być > 0');
  if (!(range.optimalM >= range.minM)) fail('range.optimalM < range.minM');
  if (!(range.maxM >= range.optimalM)) fail('range.maxM < range.optimalM');
  if (!(dispersion.fraction > 0 && dispersion.fraction < 1)) {
    fail('dispersion.fraction musi być w (0, 1)');
  }
  if (!(flight.minMs > 0)) fail('flight.minMs musi być > 0');
  if (!(flight.maxMs >= flight.minMs)) fail('flight.maxMs < flight.minMs');
  if (!(flight.arcExponent > 0)) fail('flight.arcExponent musi być > 0');
  if (
    flight.route &&
    (!(flight.route.lateralAmplitudeFraction >= 0) ||
      !(flight.route.waves > 0))
  ) {
    fail('flight.route ma nieprawidłowe parametry fali');
  }
  if (!(Number.isInteger(limits.maxRatePerMinute) && limits.maxRatePerMinute > 0)) {
    fail('limits.maxRatePerMinute musi być dodatnią liczbą całkowitą');
  }
  if (!(Number.isInteger(limits.salvoUnit) && limits.salvoUnit > 0)) {
    fail('limits.salvoUnit musi być dodatnią liczbą całkowitą');
  }
  if (!(Number.isInteger(limits.maxAmmo) && limits.maxAmmo > 0)) {
    fail('limits.maxAmmo musi być dodatnią liczbą całkowitą');
  }
  return profile;
}

/**
 * Definicje środków ogniowych w jednolitym formacie. Dodanie nowego typu:
 * wpisz `id` do `FIRE_SUPPORT_ORDER`, dodaj definicję tutaj i tekst w `pl.ts`.
 * Wartości `limits` są robocze (jeszcze nie egzekwowane per profil).
 */
export const FIRE_SUPPORT_PROFILES: Record<FireSupportId, FireSupportProfile> = {
  mortar: defineFireSupport({
    id: 'mortar',
    labelKey: 'ballistic.fireSupport.mortar',
    range: { minM: 100, optimalM: 2000, maxM: 7000 },
    dispersion: { fraction: 0.035 },
    flight: { minMs: 1200, maxMs: 7000, arcExponent: 1 },
    limits: { maxRatePerMinute: 20, salvoUnit: 1, maxAmmo: 30 },
  }),
  artillery: defineFireSupport({
    id: 'artillery',
    labelKey: 'ballistic.fireSupport.artillery',
    range: { minM: 1000, optimalM: 15000, maxM: 24000 },
    dispersion: { fraction: 0.025 },
    flight: { minMs: 1500, maxMs: 8000, arcExponent: 1 },
    limits: { maxRatePerMinute: 12, salvoUnit: 1, maxAmmo: 24 },
  }),
  rocket: defineFireSupport({
    id: 'rocket',
    labelKey: 'ballistic.fireSupport.rocket',
    range: { minM: 3000, optimalM: 20000, maxM: 40000 },
    dispersion: { fraction: 0.02 },
    // Artyleria rakietowa (dalekiego zasięgu): spłaszczony łuk — stromy wzlot,
    // wypłaszczenie w locie, stromy atak na cel.
    flight: { minMs: 1000, maxMs: 5000, arcExponent: 0.4 },
    limits: { maxRatePerMinute: 20, salvoUnit: 4, maxAmmo: 16 },
  }),
  cruise: defineFireSupport({
    id: 'cruise',
    labelKey: 'ballistic.fireSupport.cruise',
    range: { minM: 3000, optimalM: 25000, maxM: 60000 },
    dispersion: { fraction: 0.015 },
    flight: {
      minMs: 2000,
      maxMs: 9000,
      arcExponent: 0.4,
      // Falisty tor w poziomie: kilka zakrętów (jak trasa manewrująca).
      route: { lateralAmplitudeFraction: 0.12, waves: 1.25 },
    },
    limits: { maxRatePerMinute: 6, salvoUnit: 2, maxAmmo: 8 },
  }),
};

/**
 * Promień obszaru celowania (rozrzutu) na celu: rośnie liniowo z odległością
 * od środka ogniowego i średnim rozrzutem profilu.
 */
export function computeDispersionRadiusM(
  profile: FireSupportProfile,
  distanceMeters: number
): number {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return 0;
  return distanceMeters * profile.dispersion.fraction;
}

/** Format procentowy rozrzutu, np. 3,5% (przecinek dziesiętny). */
export function formatDispersionPercent(profile: FireSupportProfile): string {
  const percent = profile.dispersion.fraction * 100;
  const rounded = Math.round(percent * 10) / 10;
  return `${String(rounded).replace('.', ',')}%`;
}

/**
 * Czas animacji lotu (ms) zależny od odległości: rośnie degresywnie (≈ √zasięgu)
 * od `flight.minMs` przy minimalnym zasięgu do `flight.maxMs` przy maksymalnym.
 * Bez płaskiego sufitu — każda odległość w zasięgu danego środka ogniowego
 * daje inny czas lotu (krótszy dla bliższego celu, dłuższy dla dalszego).
 */
export function computeFlightDurationMs(
  profile: FireSupportProfile,
  distanceMeters: number
): number {
  const distance = Number.isFinite(distanceMeters)
    ? Math.max(0, distanceMeters)
    : 0;
  const rangeSpan = Math.max(1, profile.range.maxM - profile.range.minM);
  const u = Math.min(
    1,
    Math.max(0, (distance - profile.range.minM) / rangeSpan)
  );
  const ms =
    profile.flight.minMs +
    (profile.flight.maxMs - profile.flight.minMs) * Math.sqrt(u);
  return Math.round(ms);
}

/**
 * Lekko losowa wariacja fali trasy dla pojedynczego strzału (żeby kształt
 * falistej trasy nie był za każdym razem identyczny): amplituda 85–120%,
 * liczba fal ±0,25, faza ±0,45 rad. Początek i koniec trasy bez zmian.
 */
export function randomizeRouteWave(
  base: RouteWave,
  rng: () => number = Math.random
): RouteWave {
  const amplitude = base.lateralAmplitudeFraction * (0.85 + rng() * 0.35);
  const waves = Math.max(0.5, base.waves + (rng() - 0.5) * 0.5);
  const phase = (rng() - 0.5) * 0.9;
  return { lateralAmplitudeFraction: amplitude, waves, phase };
}

export const DEFAULT_FIRE_SUPPORT: FireSupportId = 'mortar';

export function isFireSupportId(value: unknown): value is FireSupportId {
  return (
    typeof value === 'string' &&
    (FIRE_SUPPORT_ORDER as readonly string[]).includes(value)
  );
}

/**
 * Punkt trasy lotu dla postępu p ∈ [0, 1]. Dla profili bez `route` to zwykła
 * prosta (geodezyjna) stanowisko→cel; z `route` — poprzeczna fala sinusoidalna
 * zaczynająca i kończąca się dokładnie w stanowisku i celu.
 */
export function computeRoutePoint(
  shooter: LatLon,
  impact: LatLon,
  progress: number,
  route?: RouteWave
): LatLon {
  const p = Math.min(1, Math.max(0, progress));
  if (p <= 0) return { lat: shooter.lat, lon: shooter.lon };
  if (p >= 1) return { lat: impact.lat, lon: impact.lon };
  const total = distanceM(shooter, impact);
  const bearing = azimuthDeg(shooter, impact);
  const base = destinationPoint(shooter, bearing, total * p);
  if (!route || route.lateralAmplitudeFraction <= 0) return base;
  const wave =
    Math.sin(Math.PI * p) *
    Math.sin(2 * Math.PI * route.waves * p + (route.phase ?? 0));
  const lateral = total * route.lateralAmplitudeFraction * wave;
  if (!Number.isFinite(lateral) || Math.abs(lateral) < 1e-6) return base;
  return destinationPoint(base, bearing + 90, lateral);
}

export function getFireSupportProfile(id: FireSupportId): FireSupportProfile {
  return FIRE_SUPPORT_PROFILES[id] ?? FIRE_SUPPORT_PROFILES[DEFAULT_FIRE_SUPPORT];
}

/** Klasyfikuje odległość do celu względem zasięgu danego środka ogniowego. */
export function classifyRange(
  profile: FireSupportProfile,
  distanceMeters: number
): RangeStatus {
  if (!Number.isFinite(distanceMeters) || distanceMeters < profile.range.minM) {
    return 'too-close';
  }
  if (distanceMeters > profile.range.maxM) {
    return 'too-far';
  }
  return 'in-range';
}

export function isInRange(
  profile: FireSupportProfile,
  distanceMeters: number
): boolean {
  return classifyRange(profile, distanceMeters) === 'in-range';
}
