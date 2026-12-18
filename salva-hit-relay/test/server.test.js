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

function hitUrl(base, params = {}) {
  const url = new URL(`${base}/salva-hit`);
  const defaults = {
    opID: 'salva-demo',
    id: 'salva-trafienie',
    lat: '52.235007',
    lon: '21.012883',
    hit_radius: '122.5',
    time: String(Math.floor(Date.now() / 1000)),
  };
  for (const [key, value] of Object.entries({ ...defaults, ...params })) {
    if (value !== null && value !== undefined) url.searchParams.set(key, value);
  }
  return url.toString();
}

test('GET /salva-hit przekazuje trafienie odbiornikowi zarejestrowanemu na opID', async () => {
  const { relay, base, wsBase } = await startRelay();
  const client = await connectWs(wsBase);
  try {
    client.send({ type: 'register', opID: 'salva-demo' });
    const registered = await client.next((m) => m.type === 'registered');
    assert.equal(registered.opID, 'salva-demo');

    const response = await fetch(hitUrl(base));
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body, { status: 'ok', delivered: 1 });

    const hit = await client.next((m) => m.type === 'hit');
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

    const response = await fetch(hitUrl(base, { opID: 'operacja-a' }));
    const body = await response.json();
    assert.deepEqual(body, { status: 'ok', delivered: 1 });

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
    const response = await fetch(hitUrl(base, { opID: 'nieznana-operacja' }));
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
      const response = await fetch(hitUrl(base, params));
      assert.equal(response.status, 400, `oczekiwano 400 dla ${JSON.stringify(params)}`);
      const body = await response.json();
      assert.equal(body.status, 'error');
    }
  } finally {
    client.close();
    await relay.stop();
  }
});

test('CORS, OPTIONS, zła ścieżka i zła metoda', async () => {
  const { relay, base } = await startRelay();
  try {
    const options = await fetch(`${base}/salva-hit`, { method: 'OPTIONS' });
    assert.equal(options.status, 204);
    assert.equal(options.headers.get('access-control-allow-origin'), '*');

    const wrongPath = await fetch(`${base}/osmand?id=x`);
    assert.equal(wrongPath.status, 404);

    const post = await fetch(`${base}/salva-hit`, { method: 'POST' });
    assert.equal(post.status, 405);

    const ok = await fetch(hitUrl(base));
    assert.equal(ok.headers.get('access-control-allow-origin'), '*');
  } finally {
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
