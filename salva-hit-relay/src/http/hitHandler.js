'use strict';

/**
 * Odbiornik HTTP zgłoszeń trafienia: GET /salva-hit
 *   ?opID=<operacja>&id=<salva-trafienie>&lat=<lat>&lon=<lon>
 *   &hit_radius=<metry>&time=<epoch s|ms>
 *
 * Odpowiedzi JSON z nagłówkami CORS (nowy serwer — Salva może czytać status).
 * Gdy nie ma aktywnej operacji (brak odbiornika na WebSocket), zwraca
 * 200 {"status":"ignored"} — zgłoszenie nie jest kolejkowane.
 */

const { normalizeOpId, normalizeDeviceId, normalizeHit } = require('../core/validation');

function createHitHandler(deps) {
  const { config, logger, rateLimiter, registry, hub } = deps;

  function sendJson(response, statusCode, body, extraHeaders = {}) {
    const payload = JSON.stringify(body);
    response.writeHead(statusCode, {
      'content-type': 'application/json; charset=utf-8',
      'content-length': Buffer.byteLength(payload),
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'content-type',
      ...extraHeaders,
    });
    response.end(payload);
  }

  return function handleHit(request, response) {
    try {
      if (request.method === 'OPTIONS') {
        response.writeHead(204, {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '600',
        });
        response.end();
        return;
      }

      if (request.method !== 'GET') {
        sendJson(response, 405, { status: 'error', reason: 'dozwolona jest tylko metoda GET' });
        return;
      }

      if (typeof request.url !== 'string' || request.url.length > config.maxUrlLength) {
        sendJson(response, 414, { status: 'error', reason: 'adres żądania jest zbyt długi' });
        return;
      }

      let url;
      try {
        url = new URL(request.url, 'http://localhost');
      } catch {
        sendJson(response, 400, { status: 'error', reason: 'niepoprawny adres żądania' });
        return;
      }

      if (url.pathname !== config.hitPath) {
        sendJson(response, 404, { status: 'error', reason: 'nieznana ścieżka' });
        return;
      }

      // Powtórzone parametry: zostaje ostatnia wartość.
      const params = Object.fromEntries(url.searchParams.entries());

      const opResult = normalizeOpId(params.opID);
      if (!opResult.ok) {
        sendJson(response, 400, { status: 'error', reason: opResult.reason });
        return;
      }
      const opID = opResult.opID;

      const idResult = normalizeDeviceId(params.id, 64);
      if (!idResult.ok) {
        sendJson(response, 400, { status: 'error', reason: idResult.reason });
        return;
      }
      const id = idResult.id;

      const limitResult = rateLimiter.check(`${opID}:${id}`);
      if (!limitResult.allowed) {
        const retryAfterSeconds = Math.max(1, Math.ceil(limitResult.retryAfterMs / 1000));
        logger.warn('przekroczony limit zgłoszeń', { opID, id, retryAfterSeconds });
        sendJson(
          response,
          429,
          { status: 'error', reason: 'zbyt wiele zgłoszeń' },
          { 'retry-after': String(retryAfterSeconds) }
        );
        return;
      }

      const normalized = normalizeHit(params, {
        now: deps.now ?? Date.now,
        maxHitAgeMs: config.maxHitAgeMs,
        maxFutureSkewMs: config.maxFutureSkewMs,
        maxHitRadiusM: config.maxHitRadiusM,
      });
      if (!normalized.ok) {
        logger.debug('odrzucone trafienie: niepoprawne dane', { opID, id, reason: normalized.reason });
        sendJson(response, 400, { status: 'error', reason: normalized.reason });
        return;
      }

      const entry = registry.get(opID);
      if (!entry) {
        logger.debug('trafienie zignorowane: brak aktywnej operacji', { opID, id });
        sendJson(response, 200, {
          status: 'ignored',
          reason: 'brak aktywnej operacji dla tego opID',
        });
        return;
      }

      // Poprawne trafienie podtrzymuje życie operacji (jak pakiet trackera w GPS Relay).
      registry.touch(opID);
      const hitId = `hit-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const hit = { ...normalized.hit, hitId };
      registry.recordHit(opID, hit);
      const delivered = hub.broadcastHit(opID, hit);
      logger.debug('trafienie przekazane', { opID, id, hitId, delivered });
      sendJson(response, 200, { status: 'ok', delivered, hitId });
    } catch (error) {
      logger.error('błąd obsługi żądania HTTP', { message: error.message });
      if (!response.headersSent) {
        sendJson(response, 500, { status: 'error', reason: 'błąd wewnętrzny serwera' });
      } else {
        response.end();
      }
    }
  };
}

module.exports = { createHitHandler };
