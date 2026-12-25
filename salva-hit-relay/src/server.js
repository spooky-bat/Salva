'use strict';

/**
 * Salva Hit Relay — punkt startowy i jedyne miejsce składania modułów.
 *
 *   konfiguracja -> logger -> rejestr opID -> limiter -> HTTP (/salva-hit) -> hub WS
 *
 * HTTP i WebSocket dzielą jeden port (jak w Node_GPS_Relay).
 */

const http = require('node:http');
const { loadConfig } = require('./config');
const { createLogger } = require('./logger');
const { createOperationRegistry } = require('./core/operations');
const { createRateLimiter } = require('./core/rateLimiter');
const { createHitHandler } = require('./http/hitHandler');
const protocol = require('./websocket/protocol');
const { createHub } = require('./websocket/hub');

function createHitRelay(options = {}) {
  const config = options.config ?? loadConfig();
  const now = options.now ?? Date.now;
  const logger = options.logger ?? createLogger({ level: config.logLevel });

  const registry = createOperationRegistry({
    ttlMs: config.operationTtlMs,
    sweepIntervalMs: config.registrySweepMs,
    maxOperations: config.maxOperations,
    now,
    logger,
  });

  const rateLimiter = createRateLimiter({
    limit: config.rateLimitMax,
    windowMs: config.rateLimitWindowMs,
    now,
  });

  const httpServer = http.createServer();

  const hub = createHub({ httpServer, config, logger, registry, protocol });

  registry.setExpireHandler((entry) => {
    hub.notifyOperationExpired(entry);
    logger.info('operacja wygasła', { opID: entry.opID });
  });

  const handleHit = createHitHandler({
    config,
    logger,
    rateLimiter,
    registry,
    hub,
    now,
  });

  httpServer.on('request', (request, response) => {
    void handleHit(request, response);
  });

  registry.start();

  function start() {
    return new Promise((resolve, reject) => {
      const onError = (error) => reject(error);
      httpServer.once('error', onError);
      httpServer.listen(config.port, config.host, () => {
        httpServer.removeListener('error', onError);
        const address = httpServer.address();
        const port = address && typeof address === 'object' ? address.port : config.port;
        logger.info('Salva Hit Relay uruchomiony', {
          host: config.host,
          port,
          hitPath: config.hitPath,
          ttlMs: config.operationTtlMs,
        });
        resolve(port);
      });
    });
  }

  async function stop() {
    registry.stop();
    await hub.close();
    await new Promise((resolve) => {
      httpServer.close(() => resolve());
      if (typeof httpServer.closeAllConnections === 'function') {
        httpServer.closeAllConnections();
      }
    });
    logger.info('serwer zatrzymany');
  }

  return { config, logger, registry, rateLimiter, hub, httpServer, start, stop };
}

if (require.main === module) {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }

  const relay = createHitRelay({ config });
  relay.start().catch((error) => {
    relay.logger.error('nie udało się uruchomić serwera', { message: error.message });
    process.exit(1);
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    relay.logger.info('otrzymano sygnał zatrzymania', { signal });
    try {
      await relay.stop();
      process.exit(0);
    } catch (error) {
      relay.logger.error('błąd podczas zatrzymywania', { message: error.message });
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('uncaughtException', (error) => {
    relay.logger.error('nieoczekiwany błąd', { message: error.message });
  });
  process.on('unhandledRejection', (reason) => {
    relay.logger.error('nieobsłużone odrzucenie obietnicy', { message: String(reason) });
  });
}

module.exports = { createHitRelay };
