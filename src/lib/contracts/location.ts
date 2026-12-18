import { create } from 'zustand';
import { platform, type GeoErrorReason, type GeoFix } from '@/lib/platform';
import { loadStored, saveStored } from '@/lib/persist';

export type LocationStatus = 'off' | 'connecting' | 'good' | 'weak' | 'error';

const ENABLED_KEY = 'salva.location.enabled.v1';
const GOOD_ACCURACY_M = 35;

function evaluateStatus(fix: GeoFix): LocationStatus {
  const ageMs = platform.clock.now() - fix.updatedAt;
  return fix.accuracyM > GOOD_ACCURACY_M || ageMs > 15000 ? 'weak' : 'good';
}

interface LocationState {
  enabled: boolean;
  status: LocationStatus;
  errorReason: GeoErrorReason | null;
  position: GeoFix | null;
  /**
   * Ręczna lokalizacja testowa (mock GPS). Gdy aktywne, pozycja pochodzi
   * z opcji deweloperskich, a odczyty GPS z portu są ignorowane.
   */
  mock: boolean;
  setEnabled: (enabled: boolean) => void;
  markConnecting: () => void;
  applyFix: (fix: GeoFix) => void;
  applyError: (reason: GeoErrorReason) => void;
  markOff: () => void;
  setMockPosition: (
    lat: number,
    lon: number,
    altitudeM?: number | null
  ) => void;
  clearMockPosition: () => void;
}

const initialEnabled = loadStored<boolean>(ENABLED_KEY, true);

export const useLocationStore = create<LocationState>((set) => ({
  enabled: initialEnabled,
  status: initialEnabled ? 'connecting' : 'off',
  errorReason: null,
  position: null,
  mock: false,

  setEnabled: (enabled) => {
    saveStored(ENABLED_KEY, enabled);
    set(
      enabled
        ? { enabled: true, status: 'connecting', errorReason: null }
        : {
            enabled: false,
            status: 'off',
            errorReason: null,
            position: null,
            mock: false,
          }
    );
  },

  markConnecting: () =>
    set((s) => (s.mock ? s : { status: 'connecting', errorReason: null })),

  applyFix: (fix) =>
    set((s) =>
      s.mock
        ? s
        : { position: fix, errorReason: null, status: evaluateStatus(fix) }
    ),

  applyError: (reason) =>
    set((s) => (s.mock ? s : { errorReason: reason, status: 'error' })),

  markOff: () =>
    set((s) =>
      s.mock ? s : { status: 'off', errorReason: null, position: null }
    ),

  setMockPosition: (lat, lon, altitudeM = null) =>
    set((s) => ({
      mock: true,
      enabled: s.enabled,
      position: {
        lat,
        lon,
        accuracyM: 3,
        altitudeM:
          typeof altitudeM === 'number' && Number.isFinite(altitudeM)
            ? Math.round(altitudeM)
            : null,
        headingDeg: null,
        speedMps: null,
        updatedAt: platform.clock.now(),
      },
      status: 'good',
      errorReason: null,
    })),

  clearMockPosition: () =>
    set((s) => ({
      mock: false,
      position: null,
      status: s.enabled ? 'connecting' : 'off',
      errorReason: null,
    })),
}));
