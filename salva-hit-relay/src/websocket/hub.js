'use strict';

/**
 * Hub WebSocket odbiorników: rejestracja po opID, heartbeat, rozsyłanie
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
    const result = registry.register(message.opID);
    if (!result.ok) {
      logger.warn('odrzucona rejestracja operacji', { opID: message.opID, reason: result.reason });
      sendError(socket, 'operation_rejected', result.reason);
      return;
    }
    registry.attachSocket(socket, message.opID);
    socket.opIDs.add(message.opID);
    safeSend(socket, protocol.buildRegistered({ opID: message.opID }));
    logger.info('odbiornik zarejestrował opID', {
      opID: message.opID,
      sockets: result.entry.sockets.size,
    });
  }

  function handleHeartbeat(socket, message) {
    const targets = message.opID ? [message.opID] : Array.from(socket.opIDs);
    let refreshed = 0;
    for (const opID of targets) {
      if (registry.touch(opID)) refreshed += 1;
    }
    safeSend(socket, protocol.buildPong({ opID: message.opID ?? null, refreshed }));
  }

  function handleMessage(socket, data, isBinary) {
    if (isBinary) {
      sendError(socket, 'binary_not_supported', 'komunikaty muszą być tekstem JSON');
      return;
    }
    const text = typeof data === 'string' ? data : data.toString('utf8');
    const parsed = protocol.parseClientMessage(text, { maxBytes: config.maxWsMessageBytes });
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
    for (const socket of entry.sockets) {
      safeSend(socket, payload);
      if (socket.opIDs) socket.opIDs.delete(entry.opID);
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
