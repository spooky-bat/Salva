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
import { queryElevationAt } from '@/lib/map/api';
import {
  loadSessionStored,
  registerSessionParticipant,
  saveSessionStored,
} from '@/lib/contracts/sessions';
import {
  DEFAULT_FIRE_SUPPORT,
  computeDispersionRadiusM,
  computeFlightDurationMs,
  getFireSupportProfile,
  isFireSupportId,
  isInRange,
  randomizeRouteWave,
  type FireSupportId,
  type RouteWave,
} from './fireSupport';

const STORAGE_KEY = 'salva.ballistic.v1';
const MAX_SALVOS = 12;
/** Szybkie strzały: maksymalna liczba pocisków jednocześnie w locie. */
export const RAPID_FIRE_MAX_CONCURRENT = 4;
/**
 * Minimalny odstęp między kolejnymi strzałami (ms) — chroni serwer relay
 * przed spamem (przy 1,5 s maks. ~40 strzałów/min < limit 60/min na opID:id).
 */
export const FIRE_COOLDOWN_MS = 1500;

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
  /** Losowa wariacja falistej trasy dla tej salwy (tylko profile z `route`). */
  route?: RouteWave;
}

interface PersistedBallistic {
  /** Pole historyczne (dawniej stały promień obszaru) — nieużywane. */
  radiusM?: number;
  target: TargetCenter | null;
  salvos: SalvoResult[];
  fireSupport?: FireSupportId;
}

function loadPersisted(): PersistedBallistic {
  return loadSessionStored<PersistedBallistic>(STORAGE_KEY, {
    target: null,
    salvos: [],
  });
}

const persisted = loadPersisted();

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
  /** Trwające loty pocisków (animacja) — może ich być kilka jednocześnie. */
  flights: ActiveFlight[];
  /** Znacznik czasu (ms), do którego trwa przerwa między strzałami. */
  fireCooldownUntil: number;
  setFireSupport: (fireSupport: FireSupportId) => void;
  dismissSalvo: () => void;
  setTarget: (target: TargetCenter | null) => void;
  fire: () => SalvoResult | null;
  /**
   * Kończy lot: zapisuje salwę, wysyła uplink i pokazuje trafienie.
   * Z `salvoId` kończy tylko ten pocisk; bez niego — wszystkie aktywne loty.
   */
  completeFlight: (salvoId?: string) => SalvoResult | null;
  /** Przerywa wszystkie aktywne loty bez zapisu (wyjście z trybu). */
  cancelFlight: () => void;
}

function snapshot(state: BallisticState): {
  target: TargetCenter | null;
  salvos: SalvoResult[];
  fireSupport: FireSupportId;
} {
  return {
    target: state.target,
    salvos: state.salvos,
    fireSupport: state.fireSupport,
  };
}

export const useBallisticStore = create<BallisticState>((set, get) => ({
  target: persisted.target ?? null,
  salvos: Array.isArray(persisted.salvos) ? persisted.salvos : [],
  fireSupport: isFireSupportId(persisted.fireSupport)
    ? persisted.fireSupport
    : DEFAULT_FIRE_SUPPORT,
  showSalvo: false,
  flights: [],
  fireCooldownUntil: 0,

  setFireSupport: (fireSupport) => {
    if (!isFireSupportId(fireSupport)) return;
    set({ fireSupport });
    saveSessionStored(STORAGE_KEY, snapshot({ ...get(), fireSupport }));
  },

  dismissSalvo: () => set({ showSalvo: false }),

  cancelFlight: () => set({ flights: [] }),

  setTarget: (target) => {
    set({ target });
    saveSessionStored(STORAGE_KEY, snapshot({ ...get(), target }));
  },

  fire: () => {
    const state = get();
    const target = state.target;
    const position = useLocationStore.getState().position;
    if (!target || !position) return null;
    // Tymczasowa opcja: ukryta strefa ostrzału nie jest liczona jako aktywny cel.
    if (useAppearanceStore.getState().hideTargetArea) return null;

    const startedAt = platform.clock.now();
    const rapidFire = useAppearanceStore.getState().rapidFireEnabled;
    // Limit tempa: minimalny odstęp między strzałami (zawsze).
    if (startedAt < state.fireCooldownUntil) return null;
    // Limit równoległych lotów: bez trybu szybkich strzałów tylko jeden pocisk;
    // z włączonym trybem maks. RAPID_FIRE_MAX_CONCURRENT pocisków naraz.
    if (
      state.flights.length > 0 &&
      (!rapidFire || state.flights.length >= RAPID_FIRE_MAX_CONCURRENT)
    ) {
      return null;
    }

    const shooter = { lat: position.lat, lon: position.lon };

    // Ograniczenie zasięgu zależy od wybranego środka ogniowego.
    const profile = getFireSupportProfile(state.fireSupport);
    const targetDistanceM = distanceM(shooter, target);
    if (!isInRange(profile, targetDistanceM)) {
      return null;
    }

    // Obszar celowania = rozrzut rosnący z odległością; punkt trafienia
    // losowany od razu w tym obszarze, ale w animacji ukryty do uderzenia.
    const dispersionRadiusM = computeDispersionRadiusM(
      profile,
      targetDistanceM
    );
    const impact = randomPointInCircle(target, dispersionRadiusM);

    const shooterElevM = queryElevationAt(shooter.lat, shooter.lon);
    const impactElevM = queryElevationAt(impact.lat, impact.lon);
    const deltaElevM =
      shooterElevM !== null && impactElevM !== null
        ? impactElevM - shooterElevM
        : null;

    const at = startedAt;
    const mgrs = formatMgrs(impact.lat, impact.lon, 1);
    const wgs84 = formatWgs84(impact.lat, impact.lon, 6);
    // Falista trasa (np. rakietowa manewrująca) — lekko inna dla każdego strzału.
    const route = profile.flight.route
      ? randomizeRouteWave(profile.flight.route)
      : undefined;

    const result: SalvoResult = {
      id: makeId('salvo'),
      at,
      target,
      radiusM: dispersionRadiusM,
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
      route,
    };

    const animate = useAppearanceStore.getState().projectileAnimation;
    if (animate) {
      // Lot pocisku: stara salwa znika, wpis/uplink dopiero po uderzeniu.
      // Kolejne strzały mogą startować, gdy poprzednie pociski są jeszcze w locie.
      const newFlight: ActiveFlight = {
        salvo: result,
        startedAt: at,
        durationMs: computeFlightDurationMs(profile, result.distanceM),
      };
      set({
        showSalvo: false,
        flights: [...state.flights, newFlight],
        fireCooldownUntil: at + FIRE_COOLDOWN_MS,
      });
      return result;
    }

    set({
      salvos: [result, ...state.salvos].slice(0, MAX_SALVOS),
      showSalvo: true,
      fireCooldownUntil: at + FIRE_COOLDOWN_MS,
    });
    saveSessionStored(STORAGE_KEY, snapshot({ ...get() }));
    void useUplinkStore.getState().submitSalvo({
      lat: impact.lat,
      lon: impact.lon,
      mgrs,
      wgs84,
      at,
      hitRadiusM: dispersionRadiusM,
    });
    return result;
  },

  completeFlight: (salvoId) => {
    const state = get();
    const finished = salvoId
      ? state.flights.filter((f) => f.salvo.id === salvoId)
      : state.flights;
    if (finished.length === 0) return null;
    const finishedIds = new Set(finished.map((f) => f.salvo.id));
    const completedAt = platform.clock.now();
    const completedSalvos: SalvoResult[] = finished.map((f) => ({
      ...f.salvo,
      at: completedAt,
    }));
    // Nowsze (później wystrzelone) na początku historii.
    const salvos = [
      ...[...completedSalvos].reverse(),
      ...state.salvos,
    ].slice(0, MAX_SALVOS);
    const remainingFlights = state.flights.filter(
      (f) => !finishedIds.has(f.salvo.id)
    );
    set({
      salvos,
      flights: remainingFlights,
      showSalvo: true,
    });
    saveSessionStored(STORAGE_KEY, snapshot({ ...get(), salvos }));
    for (const completed of completedSalvos) {
      void useUplinkStore.getState().submitSalvo({
        lat: completed.impact.lat,
        lon: completed.impact.lon,
        mgrs: completed.mgrs,
        wgs84: completed.wgs84,
        at: completedAt,
        hitRadiusM: completed.radiusM,
      });
    }
    return completedSalvos[completedSalvos.length - 1] ?? null;
  },
}));

registerSessionParticipant('ballistic', () => {
  const next = loadPersisted();
  useBallisticStore.setState({
    target: next.target ?? null,
    salvos: Array.isArray(next.salvos) ? next.salvos : [],
    fireSupport: isFireSupportId(next.fireSupport)
      ? next.fireSupport
      : DEFAULT_FIRE_SUPPORT,
    showSalvo: false,
    flights: [],
    fireCooldownUntil: 0,
  });
});
