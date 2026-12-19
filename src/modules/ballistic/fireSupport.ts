import type { MessageKey } from '@/lib/i18n';
import {
  azimuthDeg,
  destinationPoint,
  distanceM,
  type LatLon,
} from '@/lib/geo/geometry';

/**
 * Rodzaje wsparcia ogniowego (środek ogniowy). Każdy profil definiuje własne
 * ograniczenia zasięgu — od nich zależy, czy można oddać strzał do celu.
 * Wartości są roboczymi założeniami symulacji (konfigurowalne w jednym miejscu).
 */
export type FireSupportId = 'mortar' | 'artillery' | 'rocket' | 'cruise';

/**
 * Falisty tor lotu w poziomie (dla rakiet manewrujących): poprzeczne odchylenie
 * od prostej stanowisko→cel jako fala `sin(π·p) · sin(2π·waves·p)`.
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

export interface FireSupportProfile {
  id: FireSupportId;
  labelKey: MessageKey;
  /** Minimalny zasięg (m). */
  minRangeM: number;
  /** Zasięg optymalny (m) — informacyjnie / pod przyszłe parametry salwy. */
  optimalRangeM: number;
  /** Maksymalny zasięg (m). */
  maxRangeM: number;
  /**
   * Roboczy czas lotu pocisku (ms) przy minimalnym i maksymalnym zasięgu —
   * do animacji toru (założenie symulacyjne, nie odwzorowuje rzeczywistej
   * balistyki). Czas rośnie wraz z odległością w ramach zasięgu.
   */
  minFlightMs: number;
  maxFlightMs: number;
  /**
   * Kształt wizualnego łuku lotu (animacja): wykładnik `p` we wzorze
   * `h(t) = H · (4·t·(1−t))^p`. `p = 1` → zwykła parabola; `p < 1` → łuk
   * spłaszczony u góry ze stromym wzlotem i stromym opadaniem (np. rakieta).
   */
  arcExponent: number;
  /** Opcjonalny falisty tor poziomy (np. rakieta manewrująca); brak = prosta. */
  route?: RouteWave;
  /**
   * Średni rozrzut jako ułamek odległości (np. 0.035 = 3,5% zasięgu).
   * Promień obszaru celowania = odległość do celu × ten współczynnik.
   */
  dispersionFraction: number;
}

export const FIRE_SUPPORT_ORDER: FireSupportId[] = [
  'mortar',
  'artillery',
  'rocket',
  'cruise',
];

export const FIRE_SUPPORT_PROFILES: Record<FireSupportId, FireSupportProfile> = {
  mortar: {
    id: 'mortar',
    labelKey: 'ballistic.fireSupport.mortar',
    minRangeM: 100,
    optimalRangeM: 2000,
    maxRangeM: 7000,
    minFlightMs: 1200,
    maxFlightMs: 7000,
    arcExponent: 1,
    dispersionFraction: 0.035,
  },
  artillery: {
    id: 'artillery',
    labelKey: 'ballistic.fireSupport.artillery',
    minRangeM: 1000,
    optimalRangeM: 15000,
    maxRangeM: 24000,
    minFlightMs: 1500,
    maxFlightMs: 8000,
    arcExponent: 1,
    dispersionFraction: 0.025,
  },
  rocket: {
    id: 'rocket',
    labelKey: 'ballistic.fireSupport.rocket',
    minRangeM: 3000,
    optimalRangeM: 20000,
    maxRangeM: 40000,
    minFlightMs: 1000,
    maxFlightMs: 5000,
    // Artyleria rakietowa (dalekiego zasięgu): spłaszczony łuk — stromy wzlot,
    // wypłaszczenie w locie, stromy atak na cel.
    arcExponent: 0.4,
    dispersionFraction: 0.02,
  },
  cruise: {
    id: 'cruise',
    labelKey: 'ballistic.fireSupport.cruise',
    minRangeM: 3000,
    optimalRangeM: 25000,
    maxRangeM: 60000,
    minFlightMs: 2000,
    maxFlightMs: 9000,
    arcExponent: 0.4,
    // Falisty tor w poziomie: kilka zakrętów (jak trasa manewrująca).
    route: { lateralAmplitudeFraction: 0.12, waves: 1.25 },
    dispersionFraction: 0.015,
  },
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
  return distanceMeters * profile.dispersionFraction;
}

/** Format procentowy rozrzutu, np. 3,5% (przecinek dziesiętny). */
export function formatDispersionPercent(profile: FireSupportProfile): string {
  const percent = profile.dispersionFraction * 100;
  const rounded = Math.round(percent * 10) / 10;
  return `${String(rounded).replace('.', ',')}%`;
}

/**
 * Czas animacji lotu (ms) zależny od odległości: rośnie degresywnie (≈ √zasięgu)
 * od `minFlightMs` przy minimalnym zasięgu do `maxFlightMs` przy maksymalnym.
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
  const rangeSpan = Math.max(1, profile.maxRangeM - profile.minRangeM);
  const u = Math.min(
    1,
    Math.max(0, (distance - profile.minRangeM) / rangeSpan)
  );
  const ms =
    profile.minFlightMs +
    (profile.maxFlightMs - profile.minFlightMs) * Math.sqrt(u);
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
    value === 'mortar' ||
    value === 'artillery' ||
    value === 'rocket' ||
    value === 'cruise'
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
  if (!Number.isFinite(distanceMeters) || distanceMeters < profile.minRangeM) {
    return 'too-close';
  }
  if (distanceMeters > profile.maxRangeM) {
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
