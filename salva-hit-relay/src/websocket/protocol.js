'use strict';

/**
 * Protokół WebSocket Salva Hit Relay (JSON, tekst).
 *
 * Klient (odbiornik) -> serwer:
 *   { "type": "register",  "opID": "salva-demo" }
 *   { "type": "heartbeat", "opID": "salva-demo" }   // opID opcjonalne
 *
 * Serwer -> klient:
 *   { "type": "registered", "opID": "salva-demo" }
 *   { "type": "hit", "opID": "...", "id": "salva-trafienie",
 *     "lat": 52.23, "lon": 21.01, "hit_radius": 122.5,
 *     "timestamp": "...", "receivedAt": "...", "source": "salva" }
 *   { "type": "pong", "opID": "...", "refreshed": 1 }
 *   { "type": "operation_expired", "opID": "..." }
 *   { "type": "error", "code": "...", "reason": "..." }
 */

const { normalizeOpId } = require('../core/validation');

const MESSAGE_TYPES = Object.freeze({
  REGISTER: 'register',
  HEARTBEAT: 'heartbeat',
  REGISTERED: 'registered',
  HIT: 'hit',
  PONG: 'pong',
  OPERATION_EXPIRED: 'operation_expired',
  ERROR: 'error',
});

function fail(code, reason) {
  return { ok: false, code, reason };
}

function parseClientMessage(text, options = {}) {
  const maxBytes = options.maxBytes ?? 4096;
  if (typeof text !== 'string') return fail('invalid_type', 'komunikat nie jest tekstem');
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    return fail('too_large', `komunikat przekracza ${maxBytes} bajtów`);
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail('invalid_json', 'komunikat nie jest poprawnym JSON');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fail('invalid_message', 'komunikat musi być obiektem');
  }
  const type = typeof parsed.type === 'string' ? parsed.type.trim() : '';
  if (!type) return fail('missing_type', 'brak pola "type"');

  if (type === MESSAGE_TYPES.REGISTER) {
    const opResult = normalizeOpId(parsed.opID);
    if (!opResult.ok) return fail('invalid_opID', opResult.reason);
    return { ok: true, message: { type, opID: opResult.opID } };
  }
  if (type === MESSAGE_TYPES.HEARTBEAT) {
    let opID = null;
    if (parsed.opID !== undefined && parsed.opID !== null && parsed.opID !== '') {
      const opResult = normalizeOpId(parsed.opID);
      if (!opResult.ok) return fail('invalid_opID', opResult.reason);
      opID = opResult.opID;
    }
    return { ok: true, message: { type, opID } };
  }
  return fail('unknown_type', `nieznany typ komunikatu: ${type}`);
}

function buildRegistered({ opID }) {
  return { type: MESSAGE_TYPES.REGISTERED, opID };
}

function buildHit(hit) {
  return {
    type: MESSAGE_TYPES.HIT,
    opID: hit.opID,
    id: hit.id,
    lat: hit.lat,
    lon: hit.lon,
    hit_radius: hit.hit_radius,
    timestamp: hit.timestamp,
    receivedAt: hit.receivedAt,
    source: hit.source,
  };
}

function buildPong({ opID = null, refreshed = 0 }) {
  return { type: MESSAGE_TYPES.PONG, opID, refreshed };
}

function buildOperationExpired({ opID }) {
  return { type: MESSAGE_TYPES.OPERATION_EXPIRED, opID };
}

function buildError({ code = 'error', reason = 'nieznany błąd' }) {
  return { type: MESSAGE_TYPES.ERROR, code, reason };
}

function serialize(message) {
  return JSON.stringify(message);
}

module.exports = {
  MESSAGE_TYPES,
  parseClientMessage,
  buildRegistered,
  buildHit,
  buildPong,
  buildOperationExpired,
  buildError,
  serialize,
};
