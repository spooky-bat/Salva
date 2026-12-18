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
  setEnabled: (enabled: boolean) => void;
  markConnecting: () => void;
  applyFix: (fix: GeoFix) => void;
  applyError: (reason: GeoErrorReason) => void;
  markOff: () => void;
}

const initialEnabled = loadStored<boolean>(ENABLED_KEY, true);

export const useLocationStore = create<LocationState>((set) => ({
  enabled: initialEnabled,
  status: initialEnabled ? 'connecting' : 'off',
  errorReason: null,
  position: null,

  setEnabled: (enabled) => {
    saveStored(ENABLED_KEY, enabled);
    set(
      enabled
        ? { enabled: true, status: 'connecting', errorReason: null }
        : { enabled: false, status: 'off', errorReason: null, position: null }
    );
  },

  markConnecting: () =>
    set({ status: 'connecting', errorReason: null }),

  applyFix: (fix) =>
    set({ position: fix, errorReason: null, status: evaluateStatus(fix) }),

  applyError: (reason) =>
    set({ errorReason: reason, status: 'error' }),

  markOff: () =>
    set({ status: 'off', errorReason: null, position: null }),
}));
