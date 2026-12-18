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

  function detachSocket(socket) {
    let removed = 0;
    for (const entry of operations.values()) {
      if (entry.sockets.delete(socket)) removed += 1;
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

  function stats() {
    let sockets = 0;
    for (const entry of operations.values()) sockets += entry.sockets.size;
    return { operations: operations.size, sockets };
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
    detachSocket,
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
