import { create } from 'zustand';
import { makeId } from '@/lib/id';
import {
  platform,
  type UplinkAck,
  type UplinkEndpointConfig,
  type UplinkRequest,
  type UplinkResult,
  type UplinkStatus,
} from '@/lib/platform';
import {
  loadSessionStored,
  registerSessionParticipant,
  saveSessionStored,
} from '@/lib/contracts/sessions';

const CONFIG_KEY = 'salva.uplink.config.v1';
const LOG_KEY = 'salva.uplink.log.v1';
const MAX_LOG = 100;
/**
 * Jak długo po ostatnim trafieniu Salva nasłuchuje potwierdzeń (hit_ack)
 * jako obserwator operacji. TTL operacji na serwerze to 120 s — 150 s z zapasem.
 */
const OBSERVER_WINDOW_MS = 150000;

export type UplinkConfig = UplinkEndpointConfig;
export type SalvoPayload = UplinkRequest;

export interface UplinkLogEntry {
  id: string;
  at: number;
  payload: SalvoPayload;
  status: UplinkStatus;
  detail: string;
  /** Identyfikator trafienia nadany przez serwer (do dopasowania hit_ack). */
  hitId: string | null;
  /** Liczba odbiorników, do których serwer przekazał trafienie (delivered). */
  delivered: number | null;
  /** Potwierdzenia odbioru (hit_ack) dla tego trafienia — unikalne per odbiornik. */
  acks: UplinkAck[];
}

export interface UplinkCounters {
  /** Trafienia przyjęte przez serwer (status sent + hitId). */
  sent: number;
  /** Trafienia z co najmniej jednym potwierdzeniem odbioru. */
  confirmed: number;
  /** Łączna liczba potwierdzeń (unikalnych odbiorników). */
  acks: number;
}

/** Liczniki trafień/potwierdzeń z dziennika wysyłek (do panelu Ostrzał). */
export function selectUplinkCounters(log: UplinkLogEntry[]): UplinkCounters {
  let sent = 0;
  let confirmed = 0;
  let acks = 0;
  for (const entry of log) {
    if (entry.status !== 'sent' || !entry.hitId) continue;
    sent += 1;
    if (entry.acks.length > 0) confirmed += 1;
    acks += entry.acks.length;
  }
  return { sent, confirmed, acks };
}

interface UplinkState {
  config: UplinkConfig;
  log: UplinkLogEntry[];
  setConfig: (config: UplinkConfig) => void;
  /** Wysyła punkt trafienia przez UplinkPort (POST relay) i zapisuje wpis w dzienniku. */
  submitSalvo: (payload: SalvoPayload) => Promise<UplinkLogEntry>;
  clearLog: () => void;
  /** Przeładowuje konfigurację i dziennik dla aktywnej sesji (zmiana misji). */
  reloadForSession: () => void;
}

function loadConfig(): UplinkConfig {
  const stored = loadSessionStored<Partial<UplinkConfig>>(CONFIG_KEY, {});
  return {
    endpoint: typeof stored?.endpoint === 'string' ? stored.endpoint : '',
    opID: typeof stored?.opID === 'string' ? stored.opID : '',
    trackerId: typeof stored?.trackerId === 'string' ? stored.trackerId : '',
  };
}

function normalizeLog(raw: unknown): UplinkLogEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is UplinkLogEntry => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      ...item,
      hitId: typeof item.hitId === 'string' ? item.hitId : null,
      delivered: typeof item.delivered === 'number' ? item.delivered : null,
      acks: Array.isArray(item.acks)
        ? item.acks.filter(
            (ack): ack is UplinkAck =>
              Boolean(ack) && typeof ack.hitId === 'string'
          )
        : [],
    }))
    .slice(0, MAX_LOG);
}

export const useUplinkStore = create<UplinkState>((set, get) => {
  let watcher: {
    key: string;
    close: () => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  const closeWatcher = () => {
    if (!watcher) return;
    clearTimeout(watcher.timer);
    const { close } = watcher;
    watcher = null;
    close();
  };

  const applyAck = (ack: UplinkAck) => {
    let changed = false;
    const log = get().log.map((entry) => {
      if (entry.hitId !== ack.hitId) return entry;
      changed = true;
      const key = ack.receiverId ?? 'unknown';
      const exists = entry.acks.some(
        (item) => (item.receiverId ?? 'unknown') === key
      );
      const acks = exists
        ? entry.acks.map((item) =>
            (item.receiverId ?? 'unknown') === key ? ack : item
          )
        : [...entry.acks, ack];
      return { ...entry, acks };
    });
    if (!changed) return;
    saveSessionStored(LOG_KEY, log);
    set({ log });
  };

  const armObserver = (config: UplinkConfig) => {
    const endpoint = config.endpoint.trim();
    const opID = config.opID.trim();
    if (!endpoint || !opID) return;
    const key = `${endpoint}|${opID}`;
    if (watcher && watcher.key === key) {
      clearTimeout(watcher.timer);
      watcher.timer = setTimeout(closeWatcher, OBSERVER_WINDOW_MS);
      return;
    }
    closeWatcher();
    const handle = platform.uplinkAcks.watch(endpoint, opID, {
      onAck: applyAck,
    });
    watcher = {
      key,
      close: () => handle.close(),
      timer: setTimeout(closeWatcher, OBSERVER_WINDOW_MS),
    };
  };

  return {
    config: loadConfig(),
    log: normalizeLog(loadSessionStored<unknown>(LOG_KEY, [])),

    setConfig: (config) => {
      saveSessionStored(CONFIG_KEY, config);
      closeWatcher();
      set({ config });
    },

    reloadForSession: () => {
      closeWatcher();
      set({
        config: loadConfig(),
        log: normalizeLog(loadSessionStored<unknown>(LOG_KEY, [])),
      });
    },

    submitSalvo: async (payload) => {
      const config = get().config;
      let result: UplinkResult;
      try {
        result = await platform.uplink.send(payload, config);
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
        hitId: result.hitId ?? null,
        delivered: result.delivered ?? null,
        acks: [],
      };
      const log = [entry, ...get().log].slice(0, MAX_LOG);
      saveSessionStored(LOG_KEY, log);
      set({ log });
      // Nasłuch hit_ack (bezstanowa Salva: obserwator żyje tylko okno po trafieniu).
      if (result.status === 'sent' && result.hitId) armObserver(config);
      return entry;
    },

    clearLog: () => {
      saveSessionStored(LOG_KEY, []);
      set({ log: [] });
    },
  };
});

registerSessionParticipant('uplink', () => {
  useUplinkStore.getState().reloadForSession();
});
