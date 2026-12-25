'use strict';

/**
 * Konfiguracja Salva Hit Relay — wszystkie "pokrętła" w jednym miejscu.
 * Błędna wartość = czytelny błąd przy starcie, bez cichego fallbacku.
 */

const DEFAULTS = Object.freeze({
  host: '127.0.0.1',
  port: 3000,
  logLevel: 'info',
  hitPath: '/salva-hit',
  operationTtlMs: 120000,
  registrySweepMs: 15000,
  wsHeartbeatIntervalMs: 30000,
  rateLimitMax: 60,
  rateLimitWindowMs: 60000,
  maxBodyBytes: 16384,
  maxWsMessageBytes: 4096,
  maxOperations: 1000,
  maxSockets: 500,
  maxHitRadiusM: 10000,
  maxHitAgeMs: 86400000,
  maxFutureSkewMs: 300000,
});

function readInteger(env, name, fallback, min, max, problems) {
  const raw = env[name];
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  const value = Number(String(raw).trim());
  if (!Number.isInteger(value) || value < min || value > max) {
    problems.push(`${name}: oczekiwano liczby całkowitej ${min}-${max}, otrzymano "${raw}"`);
    return fallback;
  }
  return value;
}

function readString(env, name, fallback, problems) {
  const raw = env[name];
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  return String(raw).trim();
}

function readList(env, name, fallback) {
  const raw = env[name];
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  return String(raw)
    .split(',')
    .map((element) => element.trim())
    .filter((element) => element.length > 0);
}

function loadConfig(env = process.env) {
  const problems = [];

  const logLevel = readString(env, 'LOG_LEVEL', DEFAULTS.logLevel, problems);
  const knownLevels = ['debug', 'info', 'warn', 'error'];
  if (!knownLevels.includes(logLevel)) {
    problems.push(`LOG_LEVEL: dozwolone wartości to ${knownLevels.join(', ')}, otrzymano "${logLevel}"`);
  }

  let hitPath = readString(env, 'HIT_PATH', DEFAULTS.hitPath, problems);
  if (!hitPath.startsWith('/')) {
    problems.push(`HIT_PATH: musi zaczynać się od "/", otrzymano "${hitPath}"`);
    hitPath = DEFAULTS.hitPath;
  }

  const config = Object.freeze({
    host: readString(env, 'HOST', DEFAULTS.host, problems),
    port: readInteger(env, 'PORT', DEFAULTS.port, 0, 65535, problems),
    logLevel,
    hitPath,
    operationTtlMs: readInteger(env, 'OPERATION_TTL_MS', DEFAULTS.operationTtlMs, 1000, 86400000, problems),
    registrySweepMs: readInteger(env, 'REGISTRY_SWEEP_MS', DEFAULTS.registrySweepMs, 0, 3600000, problems),
    wsHeartbeatIntervalMs: readInteger(env, 'WS_HEARTBEAT_INTERVAL_MS', DEFAULTS.wsHeartbeatIntervalMs, 1000, 3600000, problems),
    rateLimitMax: readInteger(env, 'RATE_LIMIT_MAX', DEFAULTS.rateLimitMax, 1, 100000, problems),
    rateLimitWindowMs: readInteger(env, 'RATE_LIMIT_WINDOW_MS', DEFAULTS.rateLimitWindowMs, 1000, 3600000, problems),
    maxBodyBytes: readInteger(env, 'MAX_BODY_BYTES', DEFAULTS.maxBodyBytes, 256, 1048576, problems),
    maxWsMessageBytes: readInteger(env, 'MAX_WS_MESSAGE_BYTES', DEFAULTS.maxWsMessageBytes, 256, 1048576, problems),
    maxOperations: readInteger(env, 'MAX_OPERATIONS', DEFAULTS.maxOperations, 1, 100000, problems),
    maxSockets: readInteger(env, 'MAX_SOCKETS', DEFAULTS.maxSockets, 1, 100000, problems),
    maxHitRadiusM: readInteger(env, 'MAX_HIT_RADIUS_M', DEFAULTS.maxHitRadiusM, 1, 1000000, problems),
    maxHitAgeMs: readInteger(env, 'MAX_HIT_AGE_MS', DEFAULTS.maxHitAgeMs, 60000, 31536000000, problems),
    maxFutureSkewMs: readInteger(env, 'MAX_FUTURE_SKEW_MS', DEFAULTS.maxFutureSkewMs, 0, 86400000, problems),
    allowedOrigins: Object.freeze(readList(env, 'ALLOWED_ORIGINS', [])),
  });

  if (problems.length > 0) {
    const error = new Error(`Nieprawidłowa konfiguracja:\n- ${problems.join('\n- ')}`);
    error.name = 'ConfigError';
    error.problems = Object.freeze(problems.slice());
    throw error;
  }

  return config;
}

module.exports = { loadConfig, DEFAULTS };
