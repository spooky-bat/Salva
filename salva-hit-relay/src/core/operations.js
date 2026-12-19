'use strict';

/**
 * Rejestr aktywnych operacji (opID) — pamięć krótkotrwała serwera.
 * Operacja istnieje, dopóki odbiornik (WebSocket) rejestruje się / wysyła
 * heartbeat albo przychodzą poprawne trafienia z tym opID.
 */

function createOperationRegistry(options = {}) {
  const ttlMs = options.ttlMs ?? 120000;
  const sweepIntervalMs = options.sweepIntervalMs ?? 15000;
  const maxOperations = options.maxOperations ?? 1000;
  const maxHitsPerOperation = options.maxHitsPerOperation ?? 200;
  const now = options.now ?? Date.now;
  const logger = options.logger ?? null;
  const setIntervalImpl = options.setInterval ?? setInterval;
  const clearIntervalImpl = options.clearInterval ?? clearInterval;

  const operations = new Map();
  let expireHandler = null;
  let sweepTimer = null;

  function removeEntry(entry) {
    operations.delete(entry.opID);
    entry.sockets.clear();
  }

  function expireIfDue(entry) {
    if (entry.expiresAt > now()) return false;
    if (logger) logger.info('operacja wygasła', { opID: entry.opID });
    if (typeof expireHandler === 'function') {
      try {
        expireHandler(entry);
      } catch (error) {
        if (logger) logger.error('błąd obsługi wygaśnięcia operacji', { message: error.message });
      }
    }
    removeEntry(entry);
    return true;
  }

  /** Rejestruje operację lub odświeża jej TTL. */
  function register(opID) {
    const existing = operations.get(opID);
    if (existing) {
      existing.expiresAt = now() + ttlMs;
      return { ok: true, entry: existing, created: false };
    }
    if (operations.size >= maxOperations) {
      return { ok: false, reason: 'osiągnięto limit aktywnych operacji' };
    }
    const entry = {
      opID,
      createdAt: now(),
      expiresAt: now() + ttlMs,
      sockets: new Set(),
      observers: new Set(),
      receivers: new Map(),
      hits: new Map(),
    };
    operations.set(opID, entry);
    if (logger) logger.info('operacja zarejestrowana', { opID });
    return { ok: true, entry, created: true };
  }

  function get(opID) {
    const entry = operations.get(opID);
    if (!entry) return null;
    if (expireIfDue(entry)) return null;
    return entry;
  }

  function touch(opID) {
    const entry = get(opID);
    if (!entry) return false;
    entry.expiresAt = now() + ttlMs;
    return true;
  }

  function attachSocket(socket, opID) {
    const entry = get(opID);
    if (!entry) return null;
    entry.sockets.add(socket);
    return entry;
  }

  /** Podłącza obserwatora (np. Salva) do istniejącej operacji — bez tworzenia nowej. */
  function attachObserver(socket, opID) {
    const entry = get(opID);
    if (!entry) return null;
    entry.observers.add(socket);
    return entry;
  }

  function detachSocket(socket) {
    let removed = 0;
    for (const entry of operations.values()) {
      const wasReceiver = entry.sockets.delete(socket);
      const wasObserver = entry.observers.delete(socket);
      if (wasReceiver || wasObserver) removed += 1;
    }
    return removed;
  }

  function sweep() {
    let removed = 0;
    for (const entry of Array.from(operations.values())) {
      if (expireIfDue(entry)) removed += 1;
    }
    return removed;
  }

  /** Zapisuje trafienie (z hitId) w operacji — do potwierdzeń ack. */
  function recordHit(opID, hit) {
    const entry = get(opID);
    if (!entry) return null;
    entry.hits.set(hit.hitId, { hit, createdAt: now(), acks: new Map() });
    while (entry.hits.size > maxHitsPerOperation) {
      const oldestKey = entry.hits.keys().next().value;
      entry.hits.delete(oldestKey);
    }
    return hit;
  }

  function getHit(opID, hitId) {
    const entry = get(opID);
    return entry ? entry.hits.get(hitId) ?? null : null;
  }

  /** Zapisuje potwierdzenie alarmu (ack) dla trafienia. */
  function recordAck(opID, hitId, ack) {
    const record = getHit(opID, hitId);
    if (!record) return null;
    const key = ack.receiverId ?? 'unknown';
    record.acks.set(key, ack);
    return { hit: record.hit, ackCount: record.acks.size };
  }

  /** Zapisuje / aktualizuje ostatnią pozycję odbiornika w operacji. */
  function recordReceiverLocation(opID, location) {
    const entry = get(opID);
    if (!entry) return null;
    const previous = entry.receivers.get(location.id) ?? {};
    const merged = {
      ...previous,
      ...location,
      label: location.label ?? previous.label ?? null,
    };
    entry.receivers.set(location.id, merged);
    return merged;
  }

  function listReceivers(opID) {
    const entry = get(opID);
    if (!entry) return [];
    return Array.from(entry.receivers.values(), (receiver) => ({ ...receiver }));
  }

  function stats() {
    let sockets = 0;
    let observers = 0;
    let hits = 0;
    let receivers = 0;
    for (const entry of operations.values()) {
      sockets += entry.sockets.size;
      observers += entry.observers.size;
      hits += entry.hits.size;
      receivers += entry.receivers.size;
    }
    return { operations: operations.size, sockets, observers, hits, receivers };
  }

  function setExpireHandler(handler) {
    expireHandler = handler;
  }

  function start() {
    if (sweepIntervalMs > 0 && sweepTimer === null) {
      sweepTimer = setIntervalImpl(() => sweep(), sweepIntervalMs);
      if (typeof sweepTimer.unref === 'function') sweepTimer.unref();
    }
    return api;
  }

  function stop() {
    if (sweepTimer !== null) {
      clearIntervalImpl(sweepTimer);
      sweepTimer = null;
    }
  }

  const api = {
    register,
    get,
    touch,
    attachSocket,
    attachObserver,
    detachSocket,
    recordHit,
    getHit,
    recordAck,
    recordReceiverLocation,
    listReceivers,
    sweep,
    stats,
    setExpireHandler,
    start,
    stop,
    operations,
  };
  return api;
}

module.exports = { createOperationRegistry };
