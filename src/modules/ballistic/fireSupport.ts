import type { MessageKey } from '@/lib/i18n';

/**
 * Rodzaje wsparcia ogniowego (środek ogniowy). Każdy profil definiuje własne
 * ograniczenia zasięgu — od nich zależy, czy można oddać strzał do celu.
 * Wartości są roboczymi założeniami symulacji (konfigurowalne w jednym miejscu).
 */
export type FireSupportId = 'mortar' | 'artillery' | 'rocket';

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

export const DEFAULT_FIRE_SUPPORT: FireSupportId = 'mortar';

export function isFireSupportId(value: unknown): value is FireSupportId {
  return value === 'mortar' || value === 'artillery' || value === 'rocket';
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
