'use strict';

/**
 * Odbiornik HTTP zgłoszeń trafienia: POST /salva-hit
 *   Content-Type: application/json
 *   { "opID": "...", "id": "...", "lat": 52.23, "lon": 21.01,
 *     "hit_radius": 122.5, "time": <epoch s|ms> }
 *
 * Odpowiedzi JSON z nagłówkami CORS (Salva czyta status i hitId).
 * Gdy nie ma aktywnej operacji (brak odbiornika na WebSocket), zwraca
 * 200 {"status":"ignored"} — zgłoszenie nie jest kolejkowane.
 */

const { normalizeOpId, normalizeDeviceId, normalizeHit } = require('../core/validation');

function readJsonBody(request, maxBytes) {
  return new Promise((resolve) => {
    let total = 0;
    let tooLarge = false;
    const chunks = [];

    request.on('data', (chunk) => {
      if (tooLarge) return;
      total += chunk.length;
      if (total > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });

    request.on('end', () => {
      if (tooLarge) {
        resolve({
          ok: false,
          status: 413,
          reason: `treść żądania przekracza ${maxBytes} B`,
        });
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      if (raw.trim() === '') {
        resolve({
          ok: false,
          status: 400,
          reason: 'brak treści żądania (oczekiwano obiektu JSON)',
        });
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        resolve({
          ok: false,
          status: 400,
          reason: 'niepoprawny JSON w treści żądania',
        });
        return;
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        resolve({
          ok: false,
          status: 400,
          reason: 'treść żądania musi być obiektem JSON',
        });
        return;
      }
      resolve({ ok: true, value: parsed });
    });

    request.on('error', () => {
      resolve({
        ok: false,
        status: 400,
        reason: 'nie udało się odczytać treści żądania',
      });
    });
  });
}

function createHitHandler(deps) {
  const { config, logger, rateLimiter, registry, hub } = deps;

  function sendJson(response, statusCode, body, extraHeaders = {}) {
    const payload = JSON.stringify(body);
    response.writeHead(statusCode, {
      'content-type': 'application/json; charset=utf-8',
      'content-length': Buffer.byteLength(payload),
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
      ...extraHeaders,
    });
    response.end(payload);
  }

  return async function handleHit(request, response) {
    try {
      if (request.method === 'OPTIONS') {
        response.writeHead(204, {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '600',
        });
        response.end();
        return;
      }

      if (request.method !== 'POST') {
        sendJson(response, 405, {
          status: 'error',
          reason: 'dozwolona jest tylko metoda POST',
        });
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

      const contentType = String(request.headers['content-type'] || '').toLowerCase();
      if (!contentType.startsWith('application/json')) {
        sendJson(response, 415, {
          status: 'error',
          reason: 'wymagany nagłówek Content-Type: application/json',
        });
        return;
      }

      const bodyResult = await readJsonBody(
        request,
        config.maxBodyBytes ?? 16384
      );
      if (!bodyResult.ok) {
        sendJson(response, bodyResult.status, {
          status: 'error',
          reason: bodyResult.reason,
        });
        return;
      }
      const data = bodyResult.value;

      const opResult = normalizeOpId(data.opID);
      if (!opResult.ok) {
        sendJson(response, 400, { status: 'error', reason: opResult.reason });
        return;
      }
      const opID = opResult.opID;

      const idResult = normalizeDeviceId(data.id, 64);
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

      const normalized = normalizeHit(data, {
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
