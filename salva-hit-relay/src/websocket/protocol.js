'use strict';

/**
 * Protokół WebSocket Salva Hit Relay (JSON, tekst).
 *
 * Klient (odbiornik) -> serwer:
 *   { "type": "register", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet" }
 *   { "type": "register", "opID": "salva-demo", "role": "observer" }   // tylko nasłuch hit_ack (np. Salva)
 *   { "type": "heartbeat", "opID": "salva-demo" }
 *   { "type": "ack", "opID": "salva-demo", "hitId": "hit-...", "id": "receiver-1", "status": "confirmed" }
 *   { "type": "receiver_location", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet",
 *     "lat": 52.23, "lon": 21.01, "accuracy_m": 10, "time": <epoch opcjonalnie> }
 *
 * Serwer -> klient:
 *   { "type": "registered", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet" }
 *   { "type": "hit", "hitId": "hit-...", "opID": "...", "id": "salva-trafienie",
 *     "lat": ..., "lon": ..., "hit_radius": 21, "timestamp": "...", "receivedAt": "...", "source": "salva" }
 *   { "type": "ack_ok", "opID": "...", "hitId": "...", "id": "...", "status": "confirmed", "timestamp": "..." }
 *   { "type": "hit_ack", "opID": "...", "hitId": "...", "id": "...", "label": "...", "status": "...", "timestamp": "..." }
 *   { "type": "receiver_location", "opID": "...", "id": "...", "label": "...",
 *     "lat": ..., "lon": ..., "accuracy_m": ..., "timestamp": "...", "receivedAt": "..." }
 *   { "type": "pong", "opID": "...", "refreshed": 1 }
 *   { "type": "operation_expired", "opID": "..." }
 *   { "type": "error", "code": "...", "reason": "..." }
 */

const {
  normalizeOpId,
  normalizeDeviceId,
  normalizeAck,
  normalizeReceiverLocation,
  cleanLabel,
} = require('../core/validation');

const MESSAGE_TYPES = Object.freeze({
  REGISTER: 'register',
  HEARTBEAT: 'heartbeat',
  ACK: 'ack',
  RECEIVER_LOCATION: 'receiver_location',
  REGISTERED: 'registered',
  HIT: 'hit',
  ACK_OK: 'ack_ok',
  HIT_ACK: 'hit_ack',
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
    let role = 'receiver';
    if (parsed.role !== undefined && parsed.role !== null && parsed.role !== '') {
      if (parsed.role !== 'receiver' && parsed.role !== 'observer') {
        return fail('invalid_role', 'nieznana rola (dozwolone: receiver, observer)');
      }
      role = parsed.role;
    }
    let receiverId = null;
    if (parsed.id !== undefined && parsed.id !== null && parsed.id !== '') {
      const idResult = normalizeDeviceId(parsed.id, 64);
      if (!idResult.ok) return fail('invalid_id', idResult.reason);
      receiverId = idResult.id;
    }
    return {
      ok: true,
      message: {
        type,
        opID: opResult.opID,
        receiverId,
        label: cleanLabel(parsed.label, 32),
        role,
      },
    };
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

  if (type === MESSAGE_TYPES.ACK) {
    const result = normalizeAck(parsed, { now: options.now });
    if (!result.ok) return fail('invalid_ack', result.reason);
    return { ok: true, message: { type, ...result.ack } };
  }

  if (type === MESSAGE_TYPES.RECEIVER_LOCATION) {
    const result = normalizeReceiverLocation(parsed, {
      now: options.now,
      maxHitAgeMs: options.maxHitAgeMs,
      maxFutureSkewMs: options.maxFutureSkewMs,
    });
    if (!result.ok) return fail('invalid_location', result.reason);
    return { ok: true, message: { type, ...result.location } };
  }

  return fail('unknown_type', `nieznany typ komunikatu: ${type}`);
}

function buildRegistered({ opID, receiverId = null, label = null, role = 'receiver' }) {
  return { type: MESSAGE_TYPES.REGISTERED, opID, id: receiverId, label, role };
}

function buildHit(hit) {
  return {
    type: MESSAGE_TYPES.HIT,
    hitId: hit.hitId,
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

function buildAckOk(ack) {
  return {
    type: MESSAGE_TYPES.ACK_OK,
    opID: ack.opID,
    hitId: ack.hitId,
    id: ack.receiverId,
    status: ack.status,
    timestamp: ack.receivedAt,
  };
}

function buildHitAck(ack, ackCount) {
  return {
    type: MESSAGE_TYPES.HIT_ACK,
    opID: ack.opID,
    hitId: ack.hitId,
    id: ack.receiverId,
    label: ack.label,
    status: ack.status,
    timestamp: ack.receivedAt,
    ackCount,
  };
}

function buildReceiverLocation(location) {
  return {
    type: MESSAGE_TYPES.RECEIVER_LOCATION,
    opID: location.opID,
    id: location.id,
    label: location.label,
    lat: location.lat,
    lon: location.lon,
    accuracy_m: location.accuracy_m,
    timestamp: location.timestamp,
    receivedAt: location.receivedAt,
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
  buildAckOk,
  buildHitAck,
  buildReceiverLocation,
  buildPong,
  buildOperationExpired,
  buildError,
  serialize,
};
