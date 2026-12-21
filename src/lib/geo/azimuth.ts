import { formatAzimuth } from './geometry';

/** Miliradiany NATO: 6400 mil na pełny okrąg (360°). */
export const NATO_MILS_PER_TURN = 6400;

export function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function degToNatoMils(deg: number): number {
  return normalizeDeg(deg) * (NATO_MILS_PER_TURN / 360);
}

export function normalizeNatoMils(mils: number): number {
  return (
    ((Math.round(mils) % NATO_MILS_PER_TURN) + NATO_MILS_PER_TURN) %
    NATO_MILS_PER_TURN
  );
}

/** Formatuje azymut (w stopniach) wg aktualnie wybranej jednostki. */
export function formatAzimuthWithUnit(
  deg: number,
  azimuthMils: boolean
): string {
  if (azimuthMils) {
    return `${normalizeNatoMils(degToNatoMils(deg))} mrad`;
  }
  return formatAzimuth(deg);
}
