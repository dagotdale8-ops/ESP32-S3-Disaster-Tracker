import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentReports, dailyCounts } from '../src/dashboard.ts';
import { demo } from '../src/demo.ts';
import { day, expiry, maxFeedAge, week } from '../src/types.ts';

const now = Date.UTC(2026, 4, 1);

test('a relay cannot extend a stale provider past the cache limit', () => {
  const snapshot = demo(now - expiry + 1);
  snapshot.feeds.USGS = { checkedAt: now - maxFeedAge - 1, stale: true };
  const { events, expired, unavailable } = currentReports(snapshot, now);
  assert.equal(expired, false);
  assert.equal(unavailable('quake'), true);
  assert.equal(unavailable('all'), false);
  assert.ok(events.length > 0);
  assert.ok(events.every((item) => item.kind !== 'quake'));
});

test('snapshot expiration clears the map and the availability counters together', () => {
  const result = currentReports(demo(now - expiry - 1), now);
  assert.ok(result.expired);
  assert.ok(result.unavailable('all'));
  assert.deepEqual(result.events, []);
});

test('the seven-day chart and list use the same inclusive window', () => {
  const snapshot = demo(now);
  snapshot.events = [0, day - 1, day, 6 * day, week, week + 1].map((age, index) => ({
    ...snapshot.events[index],
    time: now - age,
  }));
  const { events } = currentReports(snapshot, now);
  const counts = dailyCounts(events, now);
  assert.deepEqual(counts, [2, 0, 0, 0, 0, 1, 2]);
  assert.equal(
    counts.reduce((sum, n) => sum + n, 0),
    events.length,
  );
});
