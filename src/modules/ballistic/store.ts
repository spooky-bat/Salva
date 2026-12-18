import { create } from 'zustand';
import { useLocationStore } from '@/lib/contracts/location';
import { useUplinkStore } from '@/lib/contracts/uplink';
import { formatMgrs, formatWgs84 } from '@/lib/geo/coords';
import {
  azimuthDeg,
  distanceM,
  randomPointInCircle,
} from '@/lib/geo/geometry';
import { makeId } from '@/lib/id';
import { platform } from '@/lib/platform';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { queryElevation, useMapRuntime } from '@/lib/map/runtime';
import { loadStored, saveStored } from '@/lib/persist';
import {
  DEFAULT_FIRE_SUPPORT,
  computeFlightDurationMs,
  getFireSupportProfile,
  isFireSupportId,
  isInRange,
  type FireSupportId,
} from './fireSupport';

const STORAGE_KEY = 'salva.ballistic.v1';
const MAX_SALVOS = 12;

export interface TargetCenter {
  lat: number;
  lon: number;
}

export interface SalvoResult {
  id: string;
  at: number;
  target: TargetCenter;
  radiusM: number;
  impact: { lat: number; lon: number };
  shooter: { lat: number; lon: number };
  distanceM: number;
  azimuthDeg: number;
  impactElevM: number | null;
  deltaElevM: number | null;
  mgrs: string;
  wgs84: string;
  uplinkStatus: 'mock';
  /** Środek ogniowy użyty w salwie (starsze zapisy mogą nie mieć pola). */
  fireSupport?: FireSupportId;
}

interface PersistedBallistic {
  radiusM: number;
  target: TargetCenter | null;
  salvos: SalvoResult[];
  fireSupport?: FireSupportId;
}

const persisted = loadStored<PersistedBallistic>(STORAGE_KEY, {
  radiusM: 100,
  target: null,
  salvos: [],
});

export interface ActiveFlight {
  /** Wylosowany od razu pocisk (punkt trafienia ukryty do uderzenia). */
  salvo: SalvoResult;
  startedAt: number;
  durationMs: number;
}

interface BallisticState extends PersistedBallistic {
  fireSupport: FireSupportId;
  /** Czy rysować linię i punkt ostatniej salwy (czyści się przy wyjściu z trybu). */
  showSalvo: boolean;
  /** Trwający lot pocisku (animacja); null gdy brak. */
  flight: ActiveFlight | null;
  setFireSupport: (fireSupport: FireSupportId) => void;
  dismissSalvo: () => void;
  setRadiusM: (radiusM: number) => void;
  setTarget: (target: TargetCenter | null) => void;
  fire: () => SalvoResult | null;
  /** Kończy lot: zapisuje salwę, wysyła uplink i pokazuje trafienie. */
  completeFlight: () => SalvoResult | null;
  /** Przerywa lot bez zapisu (wyjście z trybu). */
  cancelFlight: () => void;
}

function snapshot(state: BallisticState): {
  radiusM: number;
  target: TargetCenter | null;
  salvos: SalvoResult[];
  fireSupport: FireSupportId;
} {
  return {
    radiusM: state.radiusM,
    target: state.target,
    salvos: state.salvos,
    fireSupport: state.fireSupport,
  };
}

function clampRadius(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.max(10, Math.min(2000, Math.round(value)));
}

export const useBallisticStore = create<BallisticState>((set, get) => ({
  radiusM: clampRadius(persisted.radiusM ?? 100),
  target: persisted.target ?? null,
  salvos: Array.isArray(persisted.salvos) ? persisted.salvos : [],
  fireSupport: isFireSupportId(persisted.fireSupport)
    ? persisted.fireSupport
    : DEFAULT_FIRE_SUPPORT,
  showSalvo: false,
  flight: null,

  setFireSupport: (fireSupport) => {
    if (!isFireSupportId(fireSupport)) return;
    set({ fireSupport });
    saveStored(STORAGE_KEY, snapshot({ ...get(), fireSupport }));
  },

  dismissSalvo: () => set({ showSalvo: false }),

  cancelFlight: () => set({ flight: null }),

  setRadiusM: (radiusM) => {
    const next = clampRadius(radiusM);
    set({ radiusM: next });
    saveStored(STORAGE_KEY, snapshot({ ...get(), radiusM: next }));
  },

  setTarget: (target) => {
    set({ target });
    saveStored(STORAGE_KEY, snapshot({ ...get(), target }));
  },

  fire: () => {
    const state = get();
    const target = state.target;
    const position = useLocationStore.getState().position;
    if (!target || !position || state.flight) return null;

    const map = useMapRuntime.getState().map;
    const shooter = { lat: position.lat, lon: position.lon };

    // Ograniczenie zasięgu zależy od wybranego środka ogniowego.
    const profile = getFireSupportProfile(state.fireSupport);
    const targetDistanceM = distanceM(shooter, target);
    if (!isInRange(profile, targetDistanceM)) {
      return null;
    }

    // Punkt trafienia losowany od razu, ale w animacji ukryty do uderzenia.
    const impact = randomPointInCircle(target, state.radiusM);

    const shooterElevM = queryElevation(map, shooter.lat, shooter.lon);
    const impactElevM = queryElevation(map, impact.lat, impact.lon);
    const deltaElevM =
      shooterElevM !== null && impactElevM !== null
        ? impactElevM - shooterElevM
        : null;

    const at = platform.clock.now();
    const mgrs = formatMgrs(impact.lat, impact.lon, 1);
    const wgs84 = formatWgs84(impact.lat, impact.lon, 6);

    const result: SalvoResult = {
      id: makeId('salvo'),
      at,
      target,
      radiusM: state.radiusM,
      impact,
      shooter,
      distanceM: distanceM(shooter, impact),
      azimuthDeg: azimuthDeg(shooter, impact),
      impactElevM,
      deltaElevM,
      mgrs,
      wgs84,
      uplinkStatus: 'mock',
      fireSupport: state.fireSupport,
    };

    const animate = useAppearanceStore.getState().projectileAnimation;
    if (animate) {
      // Lot pocisku: stara salwa znika, wpis/uplink dopiero po uderzeniu.
      set({
        showSalvo: false,
        flight: {
          salvo: result,
          startedAt: at,
          durationMs: computeFlightDurationMs(profile, targetDistanceM),
        },
      });
      return result;
    }

    set({
      salvos: [result, ...state.salvos].slice(0, MAX_SALVOS),
      showSalvo: true,
    });
    saveStored(STORAGE_KEY, snapshot({ ...get() }));
    void useUplinkStore.getState().submitSalvo({
      lat: impact.lat,
      lon: impact.lon,
      mgrs,
      wgs84,
      at,
    });
    return result;
  },

  completeFlight: () => {
    const state = get();
    const flight = state.flight;
    if (!flight) return null;
    const completedAt = platform.clock.now();
    const completed: SalvoResult = { ...flight.salvo, at: completedAt };
    const salvos = [completed, ...state.salvos].slice(0, MAX_SALVOS);
    set({ salvos, flight: null, showSalvo: true });
    saveStored(STORAGE_KEY, snapshot({ ...get(), salvos }));
    void useUplinkStore.getState().submitSalvo({
      lat: completed.impact.lat,
      lon: completed.impact.lon,
      mgrs: completed.mgrs,
      wgs84: completed.wgs84,
      at: completedAt,
    });
    return completed;
  },
}));
