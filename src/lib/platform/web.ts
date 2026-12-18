import type {
  ClockPort,
  GeoErrorReason,
  GeoFix,
  GeoPort,
  HttpPort,
  PlatformPorts,
  StoragePort,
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

/** Buduje URL zapytania GET dla relay (endpoint + id, lat, lon, time w sekundach). */
export function buildUplinkUrl(
  payload: { lat: number; lon: number; at: number },
  config: { endpoint: string; trackerId: string }
): string {
  const url = new URL(config.endpoint);
  url.searchParams.set('id', config.trackerId);
  url.searchParams.set('lat', payload.lat.toFixed(6));
  url.searchParams.set('lon', payload.lon.toFixed(6));
  url.searchParams.set('time', String(Math.floor(payload.at / 1000)));
  return url.toString();
}

const webUplink: UplinkPort = {
  async send(payload, config) {
    const endpoint = config.endpoint.trim();
    const trackerId = config.trackerId.trim();
    if (!endpoint) {
      return { status: 'mock', detail: 'Brak endpointu — wpis tylko lokalny' };
    }
    if (!trackerId) {
      return { status: 'error', detail: 'Brak kodu trackera (id)' };
    }
    let requestUrl: string;
    try {
      requestUrl = buildUplinkUrl(payload, { endpoint, trackerId });
    } catch {
      return { status: 'error', detail: 'Nieprawidłowy adres endpointu' };
    }
    try {
      // Serwer relay nie wysyła nagłówków CORS — `no-cors` pozwala wysłać GET
      // (odpowiedź jest nieprzejrzysta, więc traktujemy udane wysłanie jako sukces).
      await fetch(requestUrl, {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        credentials: 'omit',
      });
      return {
        status: 'sent',
        detail: 'Wysłano GET /osmand (bez odczytu odpowiedzi — CORS)',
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

const clock: ClockPort = {
  now: () => Date.now(),
};

export const platform: PlatformPorts = {
  storage: webStorage,
  geo: webGeo,
  http: webHttp,
  uplink: webUplink,
  clock,
};
