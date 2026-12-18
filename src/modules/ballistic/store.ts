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
import { queryElevation, useMapRuntime } from '@/lib/map/runtime';
import { loadStored, saveStored } from '@/lib/persist';
import {
  DEFAULT_FIRE_SUPPORT,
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

interface BallisticState extends PersistedBallistic {
  fireSupport: FireSupportId;
  pickMode: boolean;
  /** Czy moduł Ostrzał jest aktualnie otwarty (rysunki na mapie tylko wtedy). */
  mapActive: boolean;
  /** Czy rysować linię i punkt ostatniej salwy (czyści się przy wyjściu z modułu). */
  showSalvo: boolean;
  setFireSupport: (fireSupport: FireSupportId) => void;
  setMapActive: (active: boolean) => void;
  setRadiusM: (radiusM: number) => void;
  setTarget: (target: TargetCenter | null) => void;
  setPickMode: (pickMode: boolean) => void;
  fire: () => SalvoResult | null;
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
  pickMode: false,
  mapActive: false,
  showSalvo: false,

  setFireSupport: (fireSupport) => {
    if (!isFireSupportId(fireSupport)) return;
    set({ fireSupport });
    saveStored(STORAGE_KEY, snapshot({ ...get(), fireSupport }));
  },

  setMapActive: (mapActive) => {
    set(
      mapActive
        ? { mapActive: true }
        : { mapActive: false, showSalvo: false }
    );
  },

  setRadiusM: (radiusM) => {
    const next = clampRadius(radiusM);
    set({ radiusM: next });
    saveStored(STORAGE_KEY, snapshot({ ...get(), radiusM: next }));
  },

  setTarget: (target) => {
    set({ target });
    saveStored(STORAGE_KEY, snapshot({ ...get(), target }));
  },

  setPickMode: (pickMode) => set({ pickMode }),

  fire: () => {
    const state = get();
    const target = state.target;
    const position = useLocationStore.getState().position;
    if (!target || !position) return null;

    const map = useMapRuntime.getState().map;
    const shooter = { lat: position.lat, lon: position.lon };

    // Ograniczenie zasięgu zależy od wybranego środka ogniowego.
    const profile = getFireSupportProfile(state.fireSupport);
    if (!isInRange(profile, distanceM(shooter, target))) {
      return null;
    }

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

    void useUplinkStore.getState().submitSalvo({
      lat: impact.lat,
      lon: impact.lon,
      mgrs,
      wgs84,
      at,
    });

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

    const salvos = [result, ...state.salvos].slice(0, MAX_SALVOS);
    set({ salvos, showSalvo: true });
    saveStored(STORAGE_KEY, snapshot({ ...get(), salvos }));
    return result;
  },
}));
