import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { api, createGateway } from '../server/gateway.ts';
import {
  expiry,
  limit,
  readSnapshot,
  validReport,
  week,
  type Report,
  type Source,
} from '../src/types.ts';

const now = Date.UTC(2026, 3, 4, 12);
const minute = 60000;
const quake: Report = {
  id: '123',
  kind: 'quake',
  lat: 4,
  lon: 116,
  title: 'Test ñ',
  time: now - minute,
  magnitude: 5,
  depth: 22,
};
const flood: Report = {
  id: '123',
  kind: 'flood',
  lat: 22,
  lon: 130,
  title: 'Sample flood',
  time: now,
  level: 'Orange',
};
const load = async (name: Source) => (name === 'USGS' ? [quake] : [flood]);

test('report validation includes the region edges and bounds values and identifiers', () => {
  assert.ok(validReport({ ...quake, time: now - week }, now));
  assert.ok(validReport(flood, now));
  for (const patch of [
    { lat: 3.99 },
    { lon: 130.1 },
    { title: ' ' },
    { magnitude: Infinity },
    { depth: NaN },
    { id: '../fake' },
    { time: now + minute + 1 },
    { kind: 'unknown' },
  ]) {
    assert.equal(validReport({ ...quake, ...patch }, now), false);
  }
});

test('gateway keeps the newest revision and sorts across independent event types', async () => {
  const get = createGateway(
    async (name) => (name === 'USGS' ? [quake, { ...quake, time: quake.time - 1 }] : [flood]),
    () => now,
  );
  const snapshot = readSnapshot(await get(), now);
  assert.deepEqual(snapshot.events, [flood, quake]);
  assert.equal(snapshot.truncated, false);
});

test('relay snapshots reject stale, future, duplicate and inconsistent data', async () => {
  const snapshot = await createGateway(load, () => now)();
  assert.throws(() => readSnapshot(snapshot, now + expiry + 1));
  assert.throws(() => readSnapshot(snapshot, now - minute - 1));
  for (const patch of [
    { version: 0 },
    { feeds: {} },
    { events: [null] },
    { events: [flood, flood] },
    { truncated: 'no' },
    { feeds: { ...snapshot.feeds, GDACS: { stale: true, checkedAt: null } } },
    { feeds: { ...snapshot.feeds, USGS: { stale: true, checkedAt: now - 61 * minute } } },
    { feeds: { ...snapshot.feeds, USGS: { stale: false, checkedAt: now + 1 } } },
  ]) {
    assert.throws(() => readSnapshot({ ...snapshot, ...patch }, now));
  }
});

test('concurrent clients share downloads and cached records age out of the rolling week', async () => {
  let clock = now;
  let calls = 0;
  const get = createGateway(
    async (name) => {
      ++calls;
      return name === 'USGS' ? [{ ...quake, time: now - week }] : [];
    },
    () => clock,
  );
  const [a, b] = await Promise.all([get(), get()]);
  assert.deepEqual(a, b);
  assert.equal(a.events.length, 1);
  clock += minute;
  assert.deepEqual((await get()).events, []);
  assert.equal(calls, 2);
});

test('an outage preserves stale data for at most an hour and never creates simulated events', async (t) => {
  t.mock.method(console, 'warn', () => {});
  let clock = now;
  let offline = true;
  let attempts = 0;
  const get = createGateway(
    async (name) => {
      if (name === 'USGS') {
        ++attempts;
        if (offline) throw new Error('offline');
      }
      return load(name);
    },
    () => clock,
  );
  const initial = readSnapshot(await get(), clock);
  assert.deepEqual(initial.events, [flood]);
  assert.deepEqual(initial.feeds.USGS, { checkedAt: null, stale: true });
  offline = false;
  clock += minute - 1;
  await get();
  assert.equal(attempts, 1);
  clock++;
  assert.deepEqual((await get()).feeds.USGS, { checkedAt: clock, stale: false });
  offline = true;
  clock += 5 * minute;
  const degraded = readSnapshot(await get(), clock);
  assert.deepEqual(degraded.feeds.USGS, { checkedAt: now + minute, stale: true });
  assert.equal(degraded.feeds.GDACS.stale, false);
  assert.deepEqual(degraded.events, [flood, quake]);
  clock = now + 61 * minute + 1;
  const expired = readSnapshot(await get(), clock);
  assert.deepEqual(expired.feeds.USGS, { checkedAt: null, stale: true });
  assert.deepEqual(expired.events, [flood]);
});

test('snapshot caps count and serialized UTF-8 bytes for the ESP32', async () => {
  for (const title of ['short', '地'.repeat(110)]) {
    const events: Report[] = Array.from({ length: limit + 5 }, (_, i) => ({
      ...quake,
      id: String(i),
      time: now - i,
      title,
    }));
    const get = createGateway(
      async (name) => (name === 'USGS' ? events : []),
      () => now,
    );
    const snapshot = readSnapshot(await get(), now);
    assert.ok(snapshot.truncated);
    assert.ok(Buffer.byteLength(JSON.stringify(snapshot)) <= 12000);
    if (title === 'short') assert.equal(snapshot.events.length, limit);
    else assert.ok(snapshot.events.length > 0 && snapshot.events.length < limit);
    assert.deepEqual(snapshot.events, events.slice(0, snapshot.events.length));
  }
});

test('local HTTP API serves exact byte length, handles failures and delegates non-API routes', async (t) => {
  const get = createGateway(load, () => now);
  let reject = false;
  const handle = api(async () => {
    if (reject) throw new Error('unavailable');
    return get();
  });
  const server = createServer((req, res) => handle(req, res, () => res.writeHead(404).end()));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = 'http://127.0.0.1:' + address.port;
  const url = base + '/api/all';
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(response.headers.get('content-type') ?? '', /application\/json/);
  const body = await response.text();
  assert.equal(Number(response.headers.get('content-length')), Buffer.byteLength(body));
  assert.deepEqual(readSnapshot(JSON.parse(body), now).events, [flood, quake]);
  const post = await fetch(url, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET');
  assert.equal((await fetch(base + '/elsewhere')).status, 404);
  reject = true;
  assert.equal((await fetch(url)).status, 503);
});
