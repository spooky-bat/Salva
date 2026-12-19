'use strict';

/**
 * Hub WebSocket odbiorników: rejestracja po opID, heartbeat, potwierdzenia
 * alarmów (ack), raporty pozycji odbiorników (receiver_location) i rozsyłanie
 * trafień tylko do połączeń zasubskrybowanych na dany opID.
 */

const { WebSocketServer, WebSocket } = require('ws');

function createHub(deps) {
  const { httpServer, config, logger, registry, protocol } = deps;
  const setIntervalImpl = deps.setInterval ?? setInterval;
  const clearIntervalImpl = deps.clearInterval ?? clearInterval;

  const wss = new WebSocketServer({
    server: httpServer,
    maxPayload: config.maxWsMessageBytes,
    perMessageDeflate: false,
  });

  function safeSend(socket, message) {
    if (socket.readyState !== WebSocket.OPEN) return false;
    try {
      socket.send(protocol.serialize(message));
      return true;
    } catch (error) {
      logger.warn('nie udało się wysłać komunikatu', { message: error.message });
      return false;
    }
  }

  function sendError(socket, code, reason) {
    safeSend(socket, protocol.buildError({ code, reason }));
  }

  function handleRegister(socket, message) {
    if (message.role === 'observer') {
      // Obserwator (np. Salva) nasłuchuje hit_ack na istniejącej operacji.
      // Nie tworzy operacji, nie jest liczony w delivered i nie podtrzymuje TTL.
      const entry = registry.get(message.opID);
      if (!entry) {
        sendError(socket, 'unknown_operation', 'brak aktywnej operacji dla tego opID');
        return;
      }
      registry.attachObserver(socket, message.opID);
      socket.opIDs.add(message.opID);
      socket.subscriptions.set(message.opID, {
        role: 'observer',
        id: null,
        label: null,
      });
      safeSend(
        socket,
        protocol.buildRegistered({
          opID: message.opID,
          receiverId: null,
          label: null,
          role: 'observer',
        })
      );
      logger.info('obserwator podłączony do operacji', {
        opID: message.opID,
        observers: entry.observers.size,
      });
      return;
    }
    const result = registry.register(message.opID);
    if (!result.ok) {
      logger.warn('odrzucona rejestracja operacji', { opID: message.opID, reason: result.reason });
      sendError(socket, 'operation_rejected', result.reason);
      return;
    }
    registry.attachSocket(socket, message.opID);
    socket.opIDs.add(message.opID);
    socket.subscriptions.set(message.opID, {
      role: 'receiver',
      id: message.receiverId,
      label: message.label,
    });
    if (message.receiverId) {
      registry.recordReceiverLocation(message.opID, {
        opID: message.opID,
        id: message.receiverId,
        label: message.label,
        lat: null,
        lon: null,
        accuracy_m: null,
        timestamp: null,
        receivedAt: null,
      });
    }
    safeSend(
      socket,
      protocol.buildRegistered({
        opID: message.opID,
        receiverId: message.receiverId,
        label: message.label,
        role: 'receiver',
      })
    );
    logger.info('odbiornik zarejestrował opID', {
      opID: message.opID,
      id: message.receiverId,
      sockets: result.entry.sockets.size,
    });
  }

  function handleHeartbeat(socket, message) {
    const targets = message.opID ? [message.opID] : Array.from(socket.opIDs);
    let refreshed = 0;
    for (const opID of targets) {
      if (socket.subscriptions.get(opID)?.role === 'observer') continue;
      if (registry.touch(opID)) refreshed += 1;
    }
    safeSend(socket, protocol.buildPong({ opID: message.opID ?? null, refreshed }));
  }

  function handleAck(socket, message) {
    if (!socket.opIDs.has(message.opID)) {
      sendError(socket, 'not_registered', 'najpierw zarejestruj opID');
      return;
    }
    const subscription = socket.subscriptions.get(message.opID);
    const ack = {
      ...message,
      receiverId: message.receiverId ?? subscription?.id ?? null,
      label: message.label ?? subscription?.label ?? null,
    };
    const recorded = registry.recordAck(message.opID, message.hitId, ack);
    if (!recorded) {
      sendError(socket, 'unknown_hit', 'brak trafienia o tym hitId w aktywnej operacji');
      return;
    }
    registry.touch(message.opID);
    safeSend(socket, protocol.buildAckOk(ack));
    const broadcast = protocol.buildHitAck(ack, recorded.ackCount);
    const entry = registry.get(message.opID);
    if (entry) {
      for (const target of entry.sockets) safeSend(target, broadcast);
      for (const target of entry.observers) safeSend(target, broadcast);
    }
    logger.info('potwierdzono trafienie', {
      opID: message.opID,
      hitId: message.hitId,
      id: ack.receiverId,
      status: ack.status,
    });
  }

  function handleReceiverLocation(socket, message) {
    if (!socket.opIDs.has(message.opID)) {
      sendError(socket, 'not_registered', 'najpierw zarejestruj opID');
      return;
    }
    const subscription = socket.subscriptions.get(message.opID);
    const location = {
      ...message,
      label: message.label ?? subscription?.label ?? null,
    };
    const saved = registry.recordReceiverLocation(message.opID, location);
    if (!saved) {
      sendError(socket, 'unknown_operation', 'brak aktywnej operacji');
      return;
    }
    socket.subscriptions.set(message.opID, {
      id: location.id,
      label: saved.label,
    });
    const payload = protocol.buildReceiverLocation(saved);
    const entry = registry.get(message.opID);
    if (entry) {
      for (const target of entry.sockets) safeSend(target, payload);
    }
    logger.debug('pozycja odbiornika', {
      opID: message.opID,
      id: location.id,
      lat: location.lat,
      lon: location.lon,
    });
  }

  function handleMessage(socket, data, isBinary) {
    if (isBinary) {
      sendError(socket, 'binary_not_supported', 'komunikaty muszą być tekstem JSON');
      return;
    }
    const text = typeof data === 'string' ? data : data.toString('utf8');
    const parsed = protocol.parseClientMessage(text, {
      maxBytes: config.maxWsMessageBytes,
      maxHitAgeMs: config.maxHitAgeMs,
      maxFutureSkewMs: config.maxFutureSkewMs,
    });
    if (!parsed.ok) {
      logger.warn('odrzucony komunikat WebSocket', { code: parsed.code, reason: parsed.reason });
      sendError(socket, parsed.code, parsed.reason);
      if (parsed.code === 'too_large') socket.close(1009, 'komunikat zbyt duży');
      return;
    }
    switch (parsed.message.type) {
      case protocol.MESSAGE_TYPES.REGISTER:
        handleRegister(socket, parsed.message);
        return;
      case protocol.MESSAGE_TYPES.HEARTBEAT:
        handleHeartbeat(socket, parsed.message);
        return;
      case protocol.MESSAGE_TYPES.ACK:
        handleAck(socket, parsed.message);
        return;
      case protocol.MESSAGE_TYPES.RECEIVER_LOCATION:
        handleReceiverLocation(socket, parsed.message);
        return;
      default:
        sendError(socket, 'unknown_type', 'nieobsługiwany typ komunikatu');
    }
  }

  wss.on('connection', (socket, request) => {
    if (wss.clients.size > config.maxSockets) {
      logger.warn('odrzucone połączenie: limit połączeń', { total: wss.clients.size });
      socket.close(1013, 'serwer zajęty');
      return;
    }
    if (config.allowedOrigins.length > 0) {
      const origin = request.headers.origin;
      if (!origin || !config.allowedOrigins.includes(origin)) {
        logger.warn('odrzucone połączenie: niedozwolone źródło', { origin: origin ?? '(brak)' });
        socket.close(1008, 'niedozwolone źródło połączenia');
        return;
      }
    }

    socket.isAlive = true;
    socket.opIDs = new Set();
    socket.subscriptions = new Map();
    logger.info('nowe połączenie WebSocket', { total: wss.clients.size });

    socket.on('pong', () => {
      socket.isAlive = true;
    });
    socket.on('message', (data, isBinary) => {
      try {
        handleMessage(socket, data, isBinary);
      } catch (error) {
        logger.error('błąd obsługi komunikatu WebSocket', { message: error.message });
        sendError(socket, 'internal_error', 'błąd wewnętrzny serwera');
      }
    });
    socket.on('close', () => {
      const removed = registry.detachSocket(socket);
      socket.opIDs.clear();
      socket.subscriptions.clear();
      logger.info('rozłączenie klienta', {
        operations: removed,
        total: Math.max(0, wss.clients.size - 1),
      });
    });
    socket.on('error', (error) => {
      logger.warn('błąd połączenia WebSocket', { message: error.message });
    });
  });

  /** Wysyła trafienie do wszystkich odbiorników danego opID. */
  function broadcastHit(opID, hit) {
    const entry = registry.get(opID);
    if (!entry) return 0;
    const payload = protocol.buildHit(hit);
    let delivered = 0;
    for (const socket of entry.sockets) {
      if (safeSend(socket, payload)) delivered += 1;
    }
    return delivered;
  }

  function notifyOperationExpired(entry) {
    const payload = protocol.buildOperationExpired({ opID: entry.opID });
    for (const socket of [...entry.sockets, ...entry.observers]) {
      safeSend(socket, payload);
      if (socket.opIDs) socket.opIDs.delete(entry.opID);
      if (socket.subscriptions) socket.subscriptions.delete(entry.opID);
    }
  }

  const heartbeatTimer = setIntervalImpl(() => {
    for (const socket of wss.clients) {
      if (socket.isAlive === false) {
        logger.debug('zamykanie martwego połączenia');
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      try {
        socket.ping();
      } catch {
        // zamkniemy w kolejnym cyklu
      }
    }
  }, config.wsHeartbeatIntervalMs);
  if (typeof heartbeatTimer.unref === 'function') heartbeatTimer.unref();

  async function close() {
    clearIntervalImpl(heartbeatTimer);
    for (const socket of wss.clients) {
      try {
        socket.close(1001, 'serwer zatrzymany');
      } catch {
        // połączenie mogło już być zamknięte
      }
    }
    await new Promise((resolve) => wss.close(() => resolve()));
  }

  return { broadcastHit, notifyOperationExpired, close, wss };
}

module.exports = { createHub };
