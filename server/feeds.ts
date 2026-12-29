import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { inRegion, object, validReport, week, type Report, type Source } from '../src/types.ts';

export const feeds = {
  USGS: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson',
  GDACS: 'https://www.gdacs.org/xml/rss.xml',
};

function title(value: unknown) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 110) : '';
}

function regionalPoint(lat: unknown, lon: unknown) {
  if (
    typeof lat !== 'number' ||
    typeof lon !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180
  )
    throw new Error('Invalid feed coordinates');
  return inRegion(lat, lon);
}

export function parseUsgs(body: string, now: number) {
  const data: unknown = JSON.parse(body);
  if (
    !object(data) ||
    data.type !== 'FeatureCollection' ||
    !Array.isArray(data.features) ||
    !object(data.metadata) ||
    data.metadata.status !== 200 ||
    typeof data.metadata.generated !== 'number' ||
    data.metadata.generated < now - 30 * 60000 ||
    data.metadata.generated > now + 60000 ||
    data.metadata.count !== data.features.length
  ) {
    throw new Error('Invalid or outdated USGS feed');
  }
  const reports: Report[] = [];
  for (const item of data.features) {
    if (
      !object(item) ||
      !object(item.properties) ||
      !object(item.geometry) ||
      item.geometry.type !== 'Point' ||
      !Array.isArray(item.geometry.coordinates)
    ) {
      throw new Error('Unknown USGS format');
    }
    const [lon, lat, depth] = item.geometry.coordinates;
    const p = item.properties;
    const type = title(p.type);
    if (!type) throw new Error('Missing USGS event type');
    if (
      type !== 'earthquake' ||
      !regionalPoint(lat, lon) ||
      (typeof p.time === 'number' && p.time < now - week)
    )
      continue;
    const report = {
      id: item.id,
      kind: 'quake',
      title: title(p.place) || 'Unnamed location',
      time: p.time,
      lat,
      lon,
      magnitude: p.mag,
      depth,
    };
    if (!validReport(report, now)) throw new Error('Invalid regional USGS record');
    reports.push(report);
  }
  return reports;
}

const xml = new XMLParser({ parseTagValue: false, processEntities: false, ignoreAttributes: true });

export function parseGdacs(body: string, now: number) {
  if (/<!DOCTYPE|<!ENTITY/i.test(body) || XMLValidator.validate(body) !== true) {
    throw new Error('Invalid GDACS XML');
  }
  const channel = xml.parse(body)?.rss?.channel;
  const published = Date.parse(channel?.pubDate);
  if (
    !Number.isFinite(published) ||
    now - published > 2 * 3600000 ||
    published > now + 60000 ||
    !channel.item
  )
    throw new Error('Missing or outdated GDACS feed');
  const reports: Report[] = [];
  for (const item of Array.isArray(channel.item) ? channel.item : [channel.item]) {
    if (!object(item)) throw new Error('Unknown GDACS format');
    const code = title(item['gdacs:eventtype']);
    if (!code) throw new Error('Missing GDACS event type');
    const kind =
      code === 'TC' ? 'cyclone' : code === 'FL' ? 'flood' : code === 'VO' ? 'volcano' : null;
    if (!kind) continue;
    const coords = item['geo:Point'];
    if (!object(coords)) throw new Error('Missing GDACS coordinates');
    const lat = Number(coords['geo:lat']);
    const lon = Number(coords['geo:long']);
    if (!title(coords['geo:lat']) || !title(coords['geo:long']))
      throw new Error('Missing GDACS coordinates');
    if (!regionalPoint(lat, lon)) continue;
    const time = Date.parse(String(item['gdacs:datemodified'] || item.pubDate));
    if (time < now - week) continue;
    const report = {
      id: item['gdacs:eventid'],
      kind,
      title: title(item.title).replaceAll('&amp;', '&'),
      lat,
      lon,
      time,
      level: item['gdacs:alertlevel'],
    };
    if (!validReport(report, now)) throw new Error('Invalid regional GDACS record');
    reports.push(report);
  }
  return reports;
}

export async function download(source: Source) {
  const response = await fetch(feeds[source], {
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
    headers: { 'User-Agent': 'ESP32-S3-Disaster-Tracker/0.1' },
  });
  if (!response.ok || !response.body) throw new Error('HTTP ' + response.status);
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > 4 * 1024 * 1024) throw new Error('Feed too large');
    parts.push(chunk);
  }
  const body = Buffer.concat(parts).toString('utf8');
  return source === 'USGS' ? parseUsgs(body, Date.now()) : parseGdacs(body, Date.now());
}
