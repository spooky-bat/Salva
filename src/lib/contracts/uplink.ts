import { create } from 'zustand';
import { makeId } from '@/lib/id';
import {
  platform,
  type UplinkEndpointConfig,
  type UplinkRequest,
  type UplinkResult,
  type UplinkStatus,
} from '@/lib/platform';
import { loadStored, saveStored } from '@/lib/persist';

const CONFIG_KEY = 'salva.uplink.config.v1';
const LOG_KEY = 'salva.uplink.log.v1';
const MAX_LOG = 30;

export type UplinkConfig = UplinkEndpointConfig;
export type SalvoPayload = UplinkRequest;

export interface UplinkLogEntry {
  id: string;
  at: number;
  payload: SalvoPayload;
  status: UplinkStatus;
  detail: string;
}

interface UplinkState {
  config: UplinkConfig;
  log: UplinkLogEntry[];
  setConfig: (config: UplinkConfig) => void;
  /** Wysyła przez UplinkPort; obecny adapter zwraca lokalny mock. */
  submitSalvo: (payload: SalvoPayload) => Promise<UplinkLogEntry>;
  clearLog: () => void;
}

const emptyConfig: UplinkConfig = {
  endpoint: '',
  headerName: '',
  headerValue: '',
};

export const useUplinkStore = create<UplinkState>((set, get) => ({
  config: loadStored<UplinkConfig>(CONFIG_KEY, emptyConfig),
  log: loadStored<UplinkLogEntry[]>(LOG_KEY, []),

  setConfig: (config) => {
    saveStored(CONFIG_KEY, config);
    set({ config });
  },

  submitSalvo: async (payload) => {
    let result: UplinkResult;
    try {
      result = await platform.uplink.send(payload, get().config);
    } catch (error) {
      result = {
        status: 'error',
        detail:
          error instanceof Error && error.message
            ? error.message
            : 'Nie udało się wysłać punktu trafienia.',
      };
    }

    const entry: UplinkLogEntry = {
      id: makeId('uplink'),
      at: platform.clock.now(),
      payload,
      status: result.status,
      detail: result.detail,
    };
    const log = [entry, ...get().log].slice(0, MAX_LOG);
    saveStored(LOG_KEY, log);
    set({ log });
    return entry;
  },

  clearLog: () => {
    saveStored(LOG_KEY, []);
    set({ log: [] });
  },
}));
