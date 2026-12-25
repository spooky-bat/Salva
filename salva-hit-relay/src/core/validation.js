'use strict';

/**
 * Walidacja i normalizacja zgłoszenia trafienia (POST /salva-hit, JSON).
 * Czyste funkcje — bez HTTP i bez zegara systemowego (czas podawany jawnie).
 *
 * Model trafienia:
 *   { opID, id, lat, lon, hit_radius, timestamp (ISO), receivedAt (ISO), source: 'salva' }
 */

const MILLISECONDS_THRESHOLD = 1e11;

const OP_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const DEVICE_ID_PATTERN = /^[a-z0-9][a-z0-9._:-]*$/;

function toNumber(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function normalizeOpId(value) {
  if (typeof value !== 'string') {
    return { ok: false, reason: 'brak lub niepoprawny opID' };
  }
  const opID = value.trim();
  if (!OP_ID_PATTERN.test(opID)) {
    return {
      ok: false,
      reason: 'opID musi mieć 1-64 znaki [A-Za-z0-9._:-] i zaczynać się literą/cyfrą',
    };
  }
  return { ok: true, opID };
}

function normalizeDeviceId(value, maxLength = 64) {
  if (typeof value !== 'string') {
    return { ok: false, reason: 'brak lub niepoprawny id' };
  }
  const id = value.trim().toLowerCase();
  if (id.length === 0 || id.length > maxLength || !DEVICE_ID_PATTERN.test(id)) {
    return {
      ok: false,
      reason: `id musi mieć 1-${maxLength} znaków [a-z0-9._:-] i zaczynać się literą/cyfrą`,
    };
  }
  return { ok: true, id };
}

function parseTimestamp(value, now, limits) {
  const raw = toNumber(value);
  if (raw === null) {
    return { ok: false, reason: 'brak lub niepoprawny znacznik czasu (time)' };
  }
  const ms = raw < MILLISECONDS_THRESHOLD ? raw * 1000 : raw;
  if (ms > now + limits.maxFutureSkewMs) {
    return { ok: false, reason: 'znacznik czasu z przyszłości' };
  }
  if (ms < now - limits.maxHitAgeMs) {
    return { ok: false, reason: 'znacznik czasu zbyt stary' };
  }
  return { ok: true, value: ms };
}

/**
 * Normalizuje obiekt JSON z żądania POST na model trafienia.
 * Wymagane: opID, id, lat, lon, hit_radius, time (lub timestamp).
 */
function normalizeHit(rawParams, options = {}) {
  const now = typeof options.now === 'function' ? options.now() : (options.now ?? Date.now());
  const limits = {
    maxHitAgeMs: options.maxHitAgeMs ?? 86400000,
    maxFutureSkewMs: options.maxFutureSkewMs ?? 300000,
    maxHitRadiusM: options.maxHitRadiusM ?? 10000,
  };

  if (rawParams === null || typeof rawParams !== 'object' || Array.isArray(rawParams)) {
    return { ok: false, reason: 'nieprawidłowe dane wejściowe' };
  }

  const opResult = normalizeOpId(rawParams.opID);
  if (!opResult.ok) return { ok: false, reason: opResult.reason };

  const idResult = normalizeDeviceId(rawParams.id);
  if (!idResult.ok) return { ok: false, reason: idResult.reason };

  const lat = toNumber(rawParams.lat);
  const lon = toNumber(rawParams.lon);
  if (lat === null || lon === null) {
    return { ok: false, reason: 'brak lub niepoprawne współrzędne lat/lon' };
  }
  if (lat < -90 || lat > 90) {
    return { ok: false, reason: 'szerokość geograficzna poza zakresem -90..90' };
  }
  if (lon < -180 || lon > 180) {
    return { ok: false, reason: 'długość geograficzna poza zakresem -180..180' };
  }
  if (lat === 0 && lon === 0) {
    return { ok: false, reason: 'współrzędne 0,0 — brak poprawnego ustalenia pozycji' };
  }

  const rawRadius = toNumber(rawParams.hit_radius);
  if (rawRadius === null) {
    return { ok: false, reason: 'brak lub niepoprawny hit_radius (metry)' };
  }
  if (rawRadius < 0 || rawRadius > limits.maxHitRadiusM) {
    return {
      ok: false,
      reason: `hit_radius poza zakresem 0..${limits.maxHitRadiusM} m`,
    };
  }

  const timeValue =
    rawParams.time !== undefined && rawParams.time !== ''
      ? rawParams.time
      : rawParams.timestamp;
  const timeResult = parseTimestamp(timeValue, now, limits);
  if (!timeResult.ok) return { ok: false, reason: timeResult.reason };

  return {
    ok: true,
    hit: {
      opID: opResult.opID,
      id: idResult.id,
      lat: round(lat, 6),
      lon: round(lon, 6),
      hit_radius: round(rawRadius, 1),
      timestamp: new Date(timeResult.value).toISOString(),
      receivedAt: new Date(now).toISOString(),
      source: 'salva',
    },
  };
}

function cleanLabel(value, maxLength = 32) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

function cleanText(value, maxLength = 128) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

/** Waliduje komunikat potwierdzenia alarmu (ack). */
function normalizeAck(raw, options = {}) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'nieprawidłowe dane wejściowe' };
  }
  const opResult = normalizeOpId(raw.opID);
  if (!opResult.ok) return { ok: false, reason: opResult.reason };
  const hitId = cleanText(raw.hitId, 128);
  if (!hitId) return { ok: false, reason: 'brak lub niepoprawny hitId' };

  let receiverId = null;
  if (raw.id !== undefined && raw.id !== null && raw.id !== '') {
    const idResult = normalizeDeviceId(raw.id, 64);
    if (!idResult.ok) return { ok: false, reason: idResult.reason };
    receiverId = idResult.id;
  }
  const now = typeof options.now === 'function' ? options.now() : (options.now ?? Date.now());
  return {
    ok: true,
    ack: {
      opID: opResult.opID,
      hitId,
      receiverId,
      label: cleanLabel(raw.label, 32),
      status: cleanText(raw.status, 32) ?? 'confirmed',
      receivedAt: new Date(now).toISOString(),
    },
  };
}

/** Waliduje raport pozycji odbiornika (receiver_location). */
function normalizeReceiverLocation(raw, options = {}) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'nieprawidłowe dane wejściowe' };
  }
  const opResult = normalizeOpId(raw.opID);
  if (!opResult.ok) return { ok: false, reason: opResult.reason };
  const idResult = normalizeDeviceId(raw.id, 64);
  if (!idResult.ok) return { ok: false, reason: idResult.reason };

  const lat = toNumber(raw.lat);
  const lon = toNumber(raw.lon);
  if (lat === null || lon === null) {
    return { ok: false, reason: 'brak lub niepoprawne współrzędne lat/lon' };
  }
  if (lat < -90 || lat > 90) {
    return { ok: false, reason: 'szerokość geograficzna poza zakresem -90..90' };
  }
  if (lon < -180 || lon > 180) {
    return { ok: false, reason: 'długość geograficzna poza zakresem -180..180' };
  }

  const rawAccuracy = toNumber(raw.accuracy_m);
  let accuracyM = null;
  if (rawAccuracy !== null) {
    if (rawAccuracy < 0 || rawAccuracy > 100000) {
      return { ok: false, reason: 'accuracy_m poza zakresem 0..100000 m' };
    }
    accuracyM = round(rawAccuracy, 1);
  }

  const now = typeof options.now === 'function' ? options.now() : (options.now ?? Date.now());
  const limits = {
    maxHitAgeMs: options.maxHitAgeMs ?? 86400000,
    maxFutureSkewMs: options.maxFutureSkewMs ?? 300000,
  };
  let timestampMs = now;
  if (raw.time !== undefined && raw.time !== null && raw.time !== '') {
    const timeResult = parseTimestamp(raw.time, now, limits);
    if (!timeResult.ok) return { ok: false, reason: timeResult.reason };
    timestampMs = timeResult.value;
  }

  return {
    ok: true,
    location: {
      opID: opResult.opID,
      id: idResult.id,
      label: cleanLabel(raw.label, 32),
      lat: round(lat, 6),
      lon: round(lon, 6),
      accuracy_m: accuracyM,
      timestamp: new Date(timestampMs).toISOString(),
      receivedAt: new Date(now).toISOString(),
    },
  };
}

module.exports = {
  normalizeHit,
  normalizeOpId,
  normalizeDeviceId,
  normalizeAck,
  normalizeReceiverLocation,
  cleanLabel,
  cleanText,
  parseTimestamp,
  toNumber,
};
