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
   * Robocza prędkość pocisku (m/s) do animacji toru — symulacyjna, nie
   * odwzorowuje rzeczywistej balistyki; wpływa tylko na czas lotu.
   */
  projectileSpeedMps: number;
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
    projectileSpeedMps: 180,
    dispersionFraction: 0.035,
  },
  artillery: {
    id: 'artillery',
    labelKey: 'ballistic.fireSupport.artillery',
    minRangeM: 1000,
    optimalRangeM: 15000,
    maxRangeM: 24000,
    projectileSpeedMps: 600,
    dispersionFraction: 0.025,
  },
  rocket: {
    id: 'rocket',
    labelKey: 'ballistic.fireSupport.rocket',
    minRangeM: 3000,
    optimalRangeM: 20000,
    maxRangeM: 40000,
    projectileSpeedMps: 1000,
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

/** Czas animacji lotu (ms) na podstawie prędkości profilu, ograniczony 1,5–6 s. */
export function computeFlightDurationMs(
  profile: FireSupportProfile,
  distanceMeters: number
): number {
  const rawMs =
    (Math.max(0, distanceMeters) / Math.max(1, profile.projectileSpeedMps)) *
    1000;
  return Math.round(Math.min(6000, Math.max(1500, rawMs)));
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
