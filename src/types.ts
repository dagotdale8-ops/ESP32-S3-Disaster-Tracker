export const kinds = ['quake', 'volcano', 'cyclone', 'flood'] as const;
export type Kind = (typeof kinds)[number];
export const sources = ['USGS', 'GDACS'] as const;
export type Source = (typeof sources)[number];

interface LocationReport {
  id: string;
  title: string;
  time: number; // UTC milliseconds, event time for USGS, modification time for GDACS
  lat: number;
  lon: number;
}

export type Report = LocationReport &
  (
    | { kind: 'quake'; magnitude: number; depth: number }
    | { kind: Exclude<Kind, 'quake'>; level: 'Green' | 'Orange' | 'Red' }
  );

export interface FeedState {
  checkedAt: number | null;
  stale: boolean;
}

export interface Snapshot {
  version: 1;
  generatedAt: number;
  feeds: Record<Source, FeedState>;
  events: Report[];
  truncated: boolean;
}

export const day = 86400000;
export const week = 7 * day;
export const expiry = 15 * 60000;
export const maxFeedAge = 3600000;
export const maxPayloadBytes = 12000;
export const limit = 40;
export const region = { south: 4, north: 22, west: 116, east: 130 };
export const codes = { flood: 'FL', volcano: 'VO', cyclone: 'TC' } as const;

export function sourceOf(event: Report): Source {
  return event.kind === 'quake' ? 'USGS' : 'GDACS';
}

export function reportLink(event: Report) {
  if (event.kind === 'quake')
    return 'https://earthquake.usgs.gov/earthquakes/eventpage/' + event.id;
  return (
    'https://www.gdacs.org/report.aspx?eventtype=' + codes[event.kind] + '&eventid=' + event.id
  );
}

export function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function inRegion(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    lat >= region.south &&
    lat <= region.north &&
    typeof lon === 'number' &&
    lon >= region.west &&
    lon <= region.east
  );
}

export function validReport(value: unknown, now: number): value is Report {
  if (
    !object(value) ||
    !inRegion(value.lat, value.lon) ||
    typeof value.title !== 'string' ||
    !value.title.trim() ||
    value.title.length > 110 ||
    typeof value.id !== 'string' ||
    typeof value.time !== 'number' ||
    !Number.isSafeInteger(value.time) ||
    value.time < now - week ||
    value.time > now + 60000
  )
    return false;
  if (value.kind === 'quake') {
    return (
      /^[a-zA-Z0-9_-]{1,40}$/.test(value.id) &&
      typeof value.magnitude === 'number' &&
      value.magnitude >= 2.5 &&
      value.magnitude <= 10 &&
      typeof value.depth === 'number' &&
      value.depth >= -20 &&
      value.depth <= 1000
    );
  }
  return (
    (value.kind === 'flood' || value.kind === 'volcano' || value.kind === 'cyclone') &&
    /^[0-9]{1,12}$/.test(value.id) &&
    (value.level === 'Green' || value.level === 'Orange' || value.level === 'Red')
  );
}

export function readSnapshot(value: unknown, now = Date.now()): Snapshot {
  if (
    !object(value) ||
    value.version !== 1 ||
    !object(value.feeds) ||
    typeof value.generatedAt !== 'number' ||
    !Number.isSafeInteger(value.generatedAt) ||
    value.generatedAt > now + 60000 ||
    now - value.generatedAt > expiry ||
    typeof value.truncated !== 'boolean' ||
    !Array.isArray(value.events) ||
    value.events.length > limit
  ) {
    throw new Error('Outdated or invalid snapshot');
  }
  const feeds = {
    USGS: readFeed(value.feeds.USGS, value.generatedAt),
    GDACS: readFeed(value.feeds.GDACS, value.generatedAt),
  };
  const events: Report[] = [];
  const ids = new Set<string>();
  for (const report of value.events) {
    if (!validReport(report, value.generatedAt)) throw new Error('Invalid report');
    const feed = feeds[sourceOf(report)];
    const key = report.kind + report.id;
    if (ids.has(key) || !feed.checkedAt) throw new Error('Inconsistent snapshot');
    ids.add(key);
    events.push(report);
  }
  return { version: 1, generatedAt: value.generatedAt, feeds, events, truncated: value.truncated };
}

function readFeed(feed: unknown, generatedAt: number): FeedState {
  if (!object(feed) || typeof feed.stale !== 'boolean') throw new Error('Invalid feed status');
  const { checkedAt, stale } = feed;
  if (checkedAt === null && stale) return { checkedAt, stale };
  if (
    typeof checkedAt !== 'number' ||
    !Number.isSafeInteger(checkedAt) ||
    checkedAt <= 0 ||
    checkedAt > generatedAt ||
    generatedAt - checkedAt > maxFeedAge
  ) {
    throw new Error('Invalid feed timestamp');
  }
  return { checkedAt, stale };
}
