export interface StoragePort {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface GeoFix {
  lat: number;
  lon: number;
  accuracyM: number;
  altitudeM: number | null;
  headingDeg: number | null;
  speedMps: number | null;
  updatedAt: number;
}

export type GeoErrorReason =
  | 'unsupported'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout';

export interface GeoPort {
  watch(
    onFix: (fix: GeoFix) => void,
    onError: (reason: GeoErrorReason) => void
  ): () => void;
}

export interface HttpPort {
  get(
    url: string,
    headers: Record<string, string>
  ): Promise<{ ok: boolean; status: number }>;
}

export interface UplinkRequest {
  lat: number;
  lon: number;
  mgrs: string;
  wgs84: string;
  at: number;
}

export interface UplinkEndpointConfig {
  /** Pełny adres endpointu GET, np. https://host/osmand. */
  endpoint: string;
  /** Kod trackera (parametr `id`) zarejestrowany w operacji po stronie serwera. */
  trackerId: string;
}

export type UplinkStatus = 'mock' | 'sent' | 'error';

export interface UplinkResult {
  status: UplinkStatus;
  detail: string;
}

/**
 * Port wysyłki punktu trafienia po zakończeniu animacji pocisku.
 * Protokół: GET `<endpoint>?id=<trackerId>&lat=<lat>&lon=<lon>&time=<epoch s>`
 * (relay OsmAnd — Node_GPS_Relay), bez wymaganych nagłówków.
 */
export interface UplinkPort {
  send(
    payload: UplinkRequest,
    config: UplinkEndpointConfig
  ): Promise<UplinkResult>;
}

export interface ClockPort {
  now(): number;
}

export interface PlatformPorts {
  storage: StoragePort;
  geo: GeoPort;
  http: HttpPort;
  uplink: UplinkPort;
  clock: ClockPort;
}
