import assert from 'node:assert/strict';
import { test } from 'node:test';
import { download, feeds, parseGdacs, parseUsgs } from '../server/feeds.ts';
import { reportLink, sourceOf, week } from '../src/types.ts';

const now = Date.UTC(2026, 3, 4, 12);
const minute = 60000;
const quake = {
  id: 'demo-123',
  type: 'Feature',
  properties: { type: 'earthquake', place: ' Sample   place  ', time: now, mag: 4.3 },
  geometry: { type: 'Point', coordinates: [123.4, 10.5, 17] },
};

function geojson(features: unknown[], metadata = {}) {
  return JSON.stringify({
    type: 'FeatureCollection',
    features,
    metadata: { count: features.length, generated: now, status: 200, ...metadata },
  });
}

test('USGS reads longitude first and excludes old, out-of-region and non-earthquake events', () => {
  const events = parseUsgs(
    geojson([
      quake,
      { ...quake, properties: { ...quake.properties, time: now - week - 1 } },
      { ...quake, geometry: { ...quake.geometry, coordinates: [130.1, 10, 33] } },
      { ...quake, properties: { ...quake.properties, type: 'explosion' } },
    ]),
    now,
  );
  assert.deepEqual(events, [
    {
      id: 'demo-123',
      title: 'Sample place',
      kind: 'quake',
      lat: 10.5,
      lon: 123.4,
      magnitude: 4.3,
      depth: 17,
      time: now,
    },
  ]);
  assert.equal(sourceOf(events[0]), 'USGS');
  assert.equal(reportLink(events[0]), 'https://earthquake.usgs.gov/earthquakes/eventpage/demo-123');
});

test('USGS distinguishes empty results from invalid, stale or incomplete responses', () => {
  assert.deepEqual(parseUsgs(geojson([]), now), []);
  for (const body of [
    '{',
    '{}',
    geojson([], { generated: now - 31 * minute }),
    geojson([], { count: 5 }),
    geojson([], { status: 500 }),
    geojson([null]),
    geojson([{ ...quake, geometry: { type: 'Point', coordinates: [] } }]),
    geojson([{ ...quake, properties: { ...quake.properties, mag: null } }]),
  ]) {
    assert.throws(() => parseUsgs(body, now));
  }
});

function rss(items: string, published = now) {
  return `<rss xmlns:gdacs="http://www.gdacs.org" xmlns:geo="http://www.w3.org/2003/01/geo/wgs84_pos#">
    <channel><pubDate>${new Date(published).toUTCString()}</pubDate>${items}</channel></rss>`;
}

function item(code: string, lat = 12, time = now) {
  return `<item>
    <title>Example &amp; test</title><gdacs:eventtype>${code}</gdacs:eventtype>
    <pubDate>${new Date(now - week).toUTCString()}</pubDate>
    <gdacs:datemodified>${new Date(time).toUTCString()}</gdacs:datemodified>
    <gdacs:eventid>123</gdacs:eventid><gdacs:alertlevel>Green</gdacs:alertlevel>
    <geo:Point><geo:lat>${lat}</geo:lat><geo:long>123.75</geo:long></geo:Point>
  </item>`;
}

test('GDACS handles single and multiple items, update time and supported hazard codes', () => {
  const single = parseGdacs(rss(item('FL')), now);
  assert.deepEqual(single, [
    {
      id: '123',
      title: 'Example & test',
      kind: 'flood',
      lat: 12,
      lon: 123.75,
      time: now,
      level: 'Green',
    },
  ]);
  assert.equal(sourceOf(single[0]), 'GDACS');
  assert.equal(reportLink(single[0]), 'https://www.gdacs.org/report.aspx?eventtype=FL&eventid=123');
  const reports = parseGdacs(
    rss(
      item('TC') + item('VO') + item('EQ') + item('FL', 33) + item('VO', 12, now - week - minute),
    ),
    now,
  );
  assert.deepEqual(
    reports.map((r) => r.kind),
    ['cyclone', 'volcano'],
  );
  assert.deepEqual(parseGdacs(rss(item('WF')), now), []);
});

test('GDACS rejects malformed, unsafe or stale XML and invalid regional records', () => {
  for (const body of [
    '<rss>',
    '<!DOCTYPE rss>' + rss(item('TC')),
    rss(''),
    rss(item('VO'), now - 121 * minute),
    rss(item('TC'), now + 2 * minute),
    rss(item('FL', NaN)),
    rss(item('VO').replace('>12</geo:lat>', '></geo:lat>')),
    rss(item('TC').replace('Green', 'Unrecognized')),
  ]) {
    assert.throws(() => parseGdacs(body, now));
  }
});

test('a missing event type must trigger stale handling instead of clearing the cache', () => {
  for (const type of [undefined, '', '  ']) {
    const body = geojson([{ ...quake, properties: { ...quake.properties, type } }]);
    assert.throws(() => parseUsgs(body, now), /Missing USGS event type/);
  }
  assert.throws(() => parseGdacs(rss(item(' ')), now), /Missing GDACS event type/);
  assert.throws(() => parseGdacs(rss(item('')), now), /Missing GDACS event type/);
});

test('feed downloads use the configured origin and reject failures and oversized bodies', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  await assert.rejects(download('USGS'), /HTTP 503/);
  const [url, options] = mock.mock.calls[0].arguments;
  assert.equal(url, feeds.USGS);
  assert.equal(options?.redirect, 'error');
  mock.mock.mockImplementation(async () => new Response(new Uint8Array(4 * 1024 * 1024 + 1)));
  await assert.rejects(download('GDACS'), /too large/);
});
