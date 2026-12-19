import type {
  ClockPort,
  GeoErrorReason,
  GeoFix,
  GeoPort,
  HttpPort,
  PlatformPorts,
  StoragePort,
  UplinkAckPort,
  UplinkPort,
} from './ports';

const webStorage: StoragePort = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Brak dostępu do storage (tryb prywatny itp.) — ignorujemy.
    }
  },
  remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // j.w.
    }
  },
};

function mapGeoError(error: GeolocationPositionError): GeoErrorReason {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return 'permission_denied';
    case error.POSITION_UNAVAILABLE:
      return 'position_unavailable';
    case error.TIMEOUT:
      return 'timeout';
    default:
      return 'position_unavailable';
  }
}

const webGeo: GeoPort = {
  watch(onFix, onError) {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      onError('unsupported');
      return () => {};
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const fix: GeoFix = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracyM: pos.coords.accuracy,
          altitudeM: pos.coords.altitude,
          headingDeg: pos.coords.heading,
          speedMps: pos.coords.speed,
          updatedAt: pos.timestamp || Date.now(),
        };
        onFix(fix);
      },
      (err) => onError(mapGeoError(err)),
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      }
    );
    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  },
};

const webHttp: HttpPort = {
  async get(url, headers) {
    const res = await fetch(url, { method: 'GET', headers });
    return { ok: res.ok, status: res.status };
  },
};

/**
 * Buduje URL zapytania GET Salva Hit Relay:
 * `<endpoint>?opID=<opID>&id=<trackerId>&lat=<lat>&lon=<lon>&hit_radius=<m>&time=<epoch s>`
 */
export function buildUplinkUrl(
  payload: { lat: number; lon: number; at: number; hitRadiusM: number },
  config: { endpoint: string; opID: string; trackerId: string }
): string {
  const url = new URL(config.endpoint);
  url.searchParams.set('opID', config.opID);
  url.searchParams.set('id', config.trackerId);
  url.searchParams.set('lat', payload.lat.toFixed(6));
  url.searchParams.set('lon', payload.lon.toFixed(6));
  url.searchParams.set('hit_radius', payload.hitRadiusM.toFixed(1));
  url.searchParams.set('time', String(Math.floor(payload.at / 1000)));
  return url.toString();
}

const webUplink: UplinkPort = {
  async send(payload, config) {
    const endpoint = config.endpoint.trim();
    const opID = config.opID.trim();
    const trackerId = config.trackerId.trim().toLowerCase();
    if (!endpoint) {
      return { status: 'mock', detail: 'Brak endpointu — wpis tylko lokalny' };
    }
    if (!opID) {
      return { status: 'error', detail: 'Brak opID (Operation ID)' };
    }
    if (!trackerId) {
      return { status: 'error', detail: 'Brak identyfikatora zgłoszenia (id)' };
    }
    let requestUrl: string;
    try {
      requestUrl = buildUplinkUrl(payload, { endpoint, opID, trackerId });
    } catch {
      return { status: 'error', detail: 'Nieprawidłowy adres endpointu' };
    }
    try {
      // Salva Hit Relay wysyła nagłówki CORS — czytamy odpowiedź i status.
      const response = await fetch(requestUrl, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
      });
      let body = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      if (!response.ok) {
        const reason = body && body.reason ? body.reason : `HTTP ${response.status}`;
        return { status: 'error', detail: `Błąd serwera: ${reason}` };
      }
      if (body && body.status === 'ok') {
        return {
          status: 'sent',
          detail: `Wysłano (delivered: ${body.delivered ?? 0})`,
          hitId: typeof body.hitId === 'string' ? body.hitId : undefined,
          delivered: typeof body.delivered === 'number' ? body.delivered : 0,
        };
      }
      if (body && body.status === 'ignored') {
        return {
          status: 'ignored',
          detail: `Zignorowano: ${body.reason ?? 'brak aktywnej operacji dla tego opID'}`,
        };
      }
      return {
        status: 'error',
        detail: body && body.reason ? body.reason : 'Nieoczekiwana odpowiedź serwera',
      };
    } catch (error) {
      return {
        status: 'error',
        detail:
          error instanceof Error && error.message
            ? error.message
            : 'Nie udało się wysłać zapytania GET',
      };
    }
  },
};

/** Zamienia endpoint HTTP(S) na adres WebSocket tego samego serwera (ws:// lub wss://). */
export function buildUplinkWsUrl(endpoint: string): string {
  const url = new URL(endpoint);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = '/';
  url.search = '';
  url.hash = '';
  return url.toString();
}

/**
 * Nasłuch potwierdzeń (hit_ack) jako obserwator operacji — po reconnect
 * ponawia `register` z `role: "observer"`, dopóki watcher nie zostanie zamknięty.
 */
const webUplinkAcks: UplinkAckPort = {
  watch(endpoint, opID, handlers) {
    let closed = false;
    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    let wsUrl: string;
    try {
      wsUrl = buildUplinkWsUrl(endpoint);
    } catch {
      handlers.onError?.('Nieprawidłowy adres endpointu');
      return { close() {} };
    }
    if (typeof WebSocket === 'undefined') {
      handlers.onError?.('Brak wsparcia WebSocket');
      return { close() {} };
    }

    const connect = () => {
      if (closed) return;
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch (error) {
        handlers.onError?.(
          error instanceof Error && error.message
            ? error.message
            : 'Nie udało się otworzyć połączenia WebSocket'
        );
        retryTimer = setTimeout(connect, 2000);
        return;
      }
      socket = ws;
      ws.onopen = () => {
        if (closed) return;
        ws.send(JSON.stringify({ type: 'register', opID, role: 'observer' }));
      };
      ws.onmessage = (event) => {
        let msg: Record<string, unknown> | null = null;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'hit_ack' && typeof msg.hitId === 'string') {
          handlers.onAck({
            hitId: msg.hitId,
            receiverId: typeof msg.id === 'string' ? msg.id : null,
            label: typeof msg.label === 'string' ? msg.label : null,
            status: typeof msg.status === 'string' ? msg.status : 'acknowledged',
            timestamp: typeof msg.timestamp === 'string' ? msg.timestamp : '',
            ackCount: typeof msg.ackCount === 'number' ? msg.ackCount : 1,
          });
        } else if (msg.type === 'error' && typeof msg.reason === 'string') {
          handlers.onError?.(msg.reason);
        }
      };
      ws.onclose = () => {
        if (socket === ws) socket = null;
        if (!closed) retryTimer = setTimeout(connect, 2000);
      };
      ws.onerror = () => {
        // Zamknięcie nastąpi automatycznie — onclose zaplanuje reconnect.
      };
    };

    connect();

    return {
      close() {
        if (closed) return;
        closed = true;
        if (retryTimer) {
          clearTimeout(retryTimer);
          retryTimer = null;
        }
        if (socket) {
          const old = socket;
          socket = null;
          try {
            old.close();
          } catch {
            // już zamknięte
          }
        }
        handlers.onClosed?.();
      },
    };
  },
};

const clock: ClockPort = {
  now: () => Date.now(),
};

export const platform: PlatformPorts = {
  storage: webStorage,
  geo: webGeo,
  http: webHttp,
  uplink: webUplink,
  uplinkAcks: webUplinkAcks,
  clock,
};
