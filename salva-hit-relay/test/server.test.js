'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { WebSocket } = require('ws');
const { createHitRelay } = require('../src/server');
const { loadConfig } = require('../src/config');

function silentLogger() {
  return { debug() {}, info() {}, warn() {}, error() {} };
}

async function startRelay() {
  const config = loadConfig({
    HOST: '127.0.0.1',
    PORT: '0',
    LOG_LEVEL: 'error',
    RATE_LIMIT_MAX: '1000',
  });
  const relay = createHitRelay({ config, logger: silentLogger() });
  const port = await relay.start();
  return { relay, base: `http://127.0.0.1:${port}`, wsBase: `ws://127.0.0.1:${port}` };
}

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const queue = [];
    const waiters = [];
    socket.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      const waiterIndex = waiters.findIndex((w) => w.predicate(msg));
      if (waiterIndex >= 0) {
        const [waiter] = waiters.splice(waiterIndex, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(msg);
      } else {
        queue.push(msg);
      }
    });
    socket.once('open', () => {
      resolve({
        socket,
        send: (obj) => socket.send(JSON.stringify(obj)),
        next: (predicate = () => true, timeoutMs = 2000) => {
          const idx = queue.findIndex(predicate);
          if (idx >= 0) return Promise.resolve(queue.splice(idx, 1)[0]);
          return new Promise((resolveNext, rejectNext) => {
            const waiter = {
              predicate,
              resolve: resolveNext,
              timer: setTimeout(() => {
                const i = waiters.indexOf(waiter);
                if (i >= 0) waiters.splice(i, 1);
                rejectNext(new Error('timeout oczekiwania na komunikat WS'));
              }, timeoutMs),
            };
            waiters.push(waiter);
          });
        },
        close: () => socket.close(),
      });
    });
    socket.once('error', reject);
  });
}

function hitPayload(overrides = {}) {
  return {
    opID: 'salva-demo',
    id: 'salva-trafienie',
    lat: 52.235007,
    lon: 21.012883,
    hit_radius: 122.5,
    time: Math.floor(Date.now() / 1000),
    ...overrides,
  };
}

function postHit(base, overrides = {}) {
  return fetch(`${base}/salva-hit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(hitPayload(overrides)),
  });
}

test('POST /salva-hit przekazuje trafienie odbiornikowi zarejestrowanemu na opID', async () => {
  const { relay, base, wsBase } = await startRelay();
  const client = await connectWs(wsBase);
  try {
    client.send({ type: 'register', opID: 'salva-demo' });
    const registered = await client.next((m) => m.type === 'registered');
    assert.equal(registered.opID, 'salva-demo');

    const response = await postHit(base);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.delivered, 1);
    assert.ok(typeof body.hitId === 'string' && body.hitId.startsWith('hit-'));

    const hit = await client.next((m) => m.type === 'hit');
    assert.equal(hit.hitId, body.hitId);
    assert.equal(hit.opID, 'salva-demo');
    assert.equal(hit.id, 'salva-trafienie');
    assert.equal(hit.lat, 52.235007);
    assert.equal(hit.lon, 21.012883);
    assert.equal(hit.hit_radius, 122.5);
    assert.equal(hit.source, 'salva');
    assert.ok(typeof hit.timestamp === 'string' && typeof hit.receivedAt === 'string');
  } finally {
    client.close();
    await relay.stop();
  }
});

test('opID izoluje odbiorniki — trafienie trafia tylko do właściwej operacji', async () => {
  const { relay, base, wsBase } = await startRelay();
  const clientA = await connectWs(wsBase);
  const clientB = await connectWs(wsBase);
  try {
    clientA.send({ type: 'register', opID: 'operacja-a' });
    clientB.send({ type: 'register', opID: 'operacja-b' });
    await clientA.next((m) => m.type === 'registered' && m.opID === 'operacja-a');
    await clientB.next((m) => m.type === 'registered' && m.opID === 'operacja-b');

    const response = await postHit(base, { opID: 'operacja-a' });
    const body = await response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.delivered, 1);

    const hit = await clientA.next((m) => m.type === 'hit');
    assert.equal(hit.opID, 'operacja-a');
    await assert.rejects(() => clientB.next((m) => m.type === 'hit', 200));
  } finally {
    clientA.close();
    clientB.close();
    await relay.stop();
  }
});

test('brak aktywnej operacji → 200 ignored (bez kolejkowania)', async () => {
  const { relay, base } = await startRelay();
  try {
    const response = await postHit(base, { opID: 'nieznana-operacja' });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, 'ignored');
  } finally {
    await relay.stop();
  }
});

test('walidacja parametrów zwraca 400', async () => {
  const { relay, base, wsBase } = await startRelay();
  const client = await connectWs(wsBase);
  try {
    client.send({ type: 'register', opID: 'salva-demo' });
    await client.next((m) => m.type === 'registered');

    const cases = [
      { hit_radius: null },
      { hit_radius: '99999' },
      { hit_radius: 'abc' },
      { opID: null },
      { id: null },
      { lat: '95' },
      { lat: '0', lon: '0' },
      { time: 'abc' },
      { time: String(Math.floor(Date.now() / 1000) - 90000) },
    ];
    for (const params of cases) {
      const response = await postHit(base, params);
      assert.equal(response.status, 400, `oczekiwano 400 dla ${JSON.stringify(params)}`);
      const body = await response.json();
      assert.equal(body.status, 'error');
    }
  } finally {
    client.close();
    await relay.stop();
  }
});

test('CORS, OPTIONS, zła ścieżka, zła metoda i błędne body', async () => {
  const { relay, base } = await startRelay();
  try {
    const options = await fetch(`${base}/salva-hit`, { method: 'OPTIONS' });
    assert.equal(options.status, 204);
    assert.equal(options.headers.get('access-control-allow-origin'), '*');
    assert.match(
      options.headers.get('access-control-allow-methods') || '',
      /POST/
    );

    const wrongPath = await fetch(`${base}/osmand`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(hitPayload()),
    });
    assert.equal(wrongPath.status, 404);

    const get = await fetch(`${base}/salva-hit`);
    assert.equal(get.status, 405);

    const wrongType = await fetch(`${base}/salva-hit`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify(hitPayload()),
    });
    assert.equal(wrongType.status, 415);

    const malformed = await fetch(`${base}/salva-hit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"opID":',
    });
    assert.equal(malformed.status, 400);

    const arrayBody = await fetch(`${base}/salva-hit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '[]',
    });
    assert.equal(arrayBody.status, 400);

    const tooLarge = await fetch(`${base}/salva-hit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...hitPayload(), padding: 'x'.repeat(20000) }),
    });
    assert.equal(tooLarge.status, 413);

    const ok = await postHit(base);
    assert.equal(ok.headers.get('access-control-allow-origin'), '*');
  } finally {
    await relay.stop();
  }
});

test('receiverId/label w register oraz potwierdzenie alarmu (ack → ack_ok + hit_ack)', async () => {
  const { relay, base, wsBase } = await startRelay();
  const client = await connectWs(wsBase);
  const watcher = await connectWs(wsBase);
  try {
    client.send({ type: 'register', opID: 'salva-demo', id: 'receiver-1', label: 'Tablet obserwatora' });
    const registered = await client.next((m) => m.type === 'registered');
    assert.equal(registered.opID, 'salva-demo');
    assert.equal(registered.id, 'receiver-1');
    assert.equal(registered.label, 'Tablet obserwatora');

    watcher.send({ type: 'register', opID: 'salva-demo', id: 'receiver-2', label: 'Telefon' });
    await watcher.next((m) => m.type === 'registered');

    const body = await (await postHit(base)).json();
    const hit = await client.next((m) => m.type === 'hit');
    assert.equal(hit.hitId, body.hitId);

    client.send({ type: 'ack', opID: 'salva-demo', hitId: hit.hitId, status: 'confirmed' });
    const ackOk = await client.next((m) => m.type === 'ack_ok');
    assert.equal(ackOk.hitId, hit.hitId);
    assert.equal(ackOk.id, 'receiver-1');
    assert.equal(ackOk.status, 'confirmed');

    const hitAck = await watcher.next((m) => m.type === 'hit_ack');
    assert.equal(hitAck.hitId, hit.hitId);
    assert.equal(hitAck.id, 'receiver-1');
    assert.equal(hitAck.ackCount, 1);
  } finally {
    client.close();
    watcher.close();
    await relay.stop();
  }
});

test('ack z nieznanym hitId lub bez rejestracji zwraca error', async () => {
  const { relay, wsBase } = await startRelay();
  const client = await connectWs(wsBase);
  try {
    client.send({ type: 'ack', opID: 'salva-demo', hitId: 'hit-x' });
    const notRegistered = await client.next((m) => m.type === 'error');
    assert.equal(notRegistered.code, 'not_registered');

    client.send({ type: 'register', opID: 'salva-demo', id: 'receiver-1' });
    await client.next((m) => m.type === 'registered');
    client.send({ type: 'ack', opID: 'salva-demo', hitId: 'hit-x' });
    const unknown = await client.next((m) => m.type === 'error');
    assert.equal(unknown.code, 'unknown_hit');
  } finally {
    client.close();
    await relay.stop();
  }
});

test('receiver_location zapisuje i rozsyła pozycję odbiornika', async () => {
  const { relay, wsBase } = await startRelay();
  const client = await connectWs(wsBase);
  const watcher = await connectWs(wsBase);
  try {
    client.send({ type: 'register', opID: 'salva-demo', id: 'receiver-1', label: 'Tablet' });
    await client.next((m) => m.type === 'registered');
    watcher.send({ type: 'register', opID: 'salva-demo', id: 'receiver-2' });
    await watcher.next((m) => m.type === 'registered');

    client.send({
      type: 'receiver_location',
      opID: 'salva-demo',
      id: 'receiver-1',
      lat: 52.2297,
      lon: 21.0122,
      accuracy_m: 12.5,
    });
    const loc = await watcher.next((m) => m.type === 'receiver_location');
    assert.equal(loc.opID, 'salva-demo');
    assert.equal(loc.id, 'receiver-1');
    assert.equal(loc.label, 'Tablet');
    assert.equal(loc.lat, 52.2297);
    assert.equal(loc.lon, 21.0122);
    assert.equal(loc.accuracy_m, 12.5);
    assert.ok(typeof loc.timestamp === 'string' && typeof loc.receivedAt === 'string');

    const list = relay.registry.listReceivers('salva-demo');
    assert.equal(list.find((r) => r.id === 'receiver-1')?.lat, 52.2297);

    client.send({ type: 'receiver_location', opID: 'salva-demo', id: 'receiver-1', lat: 999, lon: 21 });
    const err = await client.next((m) => m.type === 'error');
    assert.equal(err.code, 'invalid_location');
  } finally {
    client.close();
    watcher.close();
    await relay.stop();
  }
});

test('observer (Salva) dostaje hit_ack, ale nie jest liczony w delivered i nie tworzy operacji', async () => {
  const { relay, base, wsBase } = await startRelay();
  const observerOnly = await connectWs(wsBase);
  const receiver = await connectWs(wsBase);
  const observer = await connectWs(wsBase);
  try {
    // Obserwator bez odbiornika nie tworzy operacji.
    observerOnly.send({ type: 'register', opID: 'salva-demo', role: 'observer' });
    const unknown = await observerOnly.next((m) => m.type === 'error');
    assert.equal(unknown.code, 'unknown_operation');

    receiver.send({ type: 'register', opID: 'salva-demo', id: 'receiver-1', label: 'Telefon' });
    await receiver.next((m) => m.type === 'registered');

    observer.send({ type: 'register', opID: 'salva-demo', role: 'observer' });
    const registered = await observer.next((m) => m.type === 'registered');
    assert.equal(registered.role, 'observer');

    const body = await (await postHit(base)).json();
    assert.equal(body.status, 'ok');
    assert.equal(body.delivered, 1, 'obserwator nie jest liczony w delivered');

    const hit = await receiver.next((m) => m.type === 'hit');
    assert.equal(hit.hitId, body.hitId);

    receiver.send({ type: 'ack', opID: 'salva-demo', hitId: hit.hitId, status: 'acknowledged' });
    await receiver.next((m) => m.type === 'ack_ok');

    const ack = await observer.next((m) => m.type === 'hit_ack');
    assert.equal(ack.hitId, hit.hitId);
    assert.equal(ack.id, 'receiver-1');
    assert.equal(ack.status, 'acknowledged');
    assert.equal(ack.ackCount, 1);

    // Observer nie odświeża TTL operacji.
    const refreshedBefore = relay.registry.get('salva-demo').expiresAt;
    observer.send({ type: 'heartbeat', opID: 'salva-demo' });
    const pong = await observer.next((m) => m.type === 'pong');
    assert.equal(pong.refreshed, 0);
    assert.equal(relay.registry.get('salva-demo').expiresAt, refreshedBefore);
  } finally {
    observerOnly.close();
    receiver.close();
    observer.close();
    await relay.stop();
  }
});

test('heartbeat odświeża operację i zwraca pong', async () => {
  const { relay, wsBase } = await startRelay();
  const client = await connectWs(wsBase);
  try {
    client.send({ type: 'register', opID: 'salva-demo' });
    await client.next((m) => m.type === 'registered');
    client.send({ type: 'heartbeat', opID: 'salva-demo' });
    const pong = await client.next((m) => m.type === 'pong');
    assert.equal(pong.opID, 'salva-demo');
    assert.equal(pong.refreshed, 1);
  } finally {
    client.close();
    await relay.stop();
  }
});
