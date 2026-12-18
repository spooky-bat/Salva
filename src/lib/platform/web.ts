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

const webUplink: UplinkPort = {
  async send() {
    // Protokół GET nieustalony — na razie tylko lokalny wpis w dzienniku.
    return {
      status: 'mock',
      detail: 'Protokół nieustalony — wpis tylko lokalny',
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
  clock,
};
