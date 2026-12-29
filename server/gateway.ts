import type { IncomingMessage, ServerResponse } from 'node:http';
import { download } from './feeds.ts';
import {
  limit,
  maxFeedAge,
  maxPayloadBytes,
  sources,
  week,
  type FeedState,
  type Report,
  type Snapshot,
  type Source,
} from '../src/types.ts';

type Cache = FeedState & { reports: Report[]; retryAt: number };
const empty = (): Cache => ({ checkedAt: null, stale: true, reports: [], retryAt: 0 });

export function createGateway(load = download, clock = Date.now) {
  const cache = { USGS: empty(), GDACS: empty() };
  let pending: Promise<void[]> | undefined;

  async function refresh(name: Source) {
    const feed = cache[name];
    if (clock() < feed.retryAt) return;
    try {
      feed.reports = await load(name);
      feed.checkedAt = clock();
      feed.stale = false;
      feed.retryAt = clock() + 5 * 60000;
    } catch (error) {
      console.warn(name, error instanceof Error ? error.message : 'Unavailable');
      feed.stale = true;
      feed.retryAt = clock() + 60000;
    }
  }

  return async (): Promise<Snapshot> => {
    pending ??= Promise.all(sources.map(refresh)).finally(() => {
      pending = undefined;
    });
    await pending;
    const now = clock();
    const reports = new Map<string, Report>();
    const feeds = {} as Snapshot['feeds'];
    for (const name of sources) {
      const { checkedAt, stale, reports: items } = cache[name];
      const expired = checkedAt === null || now - checkedAt > maxFeedAge;
      feeds[name] = { stale: stale || expired, checkedAt: expired ? null : checkedAt };
      if (expired) continue;
      for (const item of items) {
        const key = item.kind + item.id;
        if (item.time >= now - week && item.time > (reports.get(key)?.time ?? 0))
          reports.set(key, item);
      }
    }
    const events = [...reports.values()].sort((a, b) => b.time - a.time);
    const snapshot = {
      version: 1 as const,
      generatedAt: now,
      feeds,
      events: events.slice(0, limit),
      truncated: events.length > limit,
    };
    // Bound the serialized payload as well as the count for the microcontroller.
    while (Buffer.byteLength(JSON.stringify(snapshot)) > maxPayloadBytes) {
      snapshot.events.pop();
      snapshot.truncated = true;
    }
    return snapshot;
  };
}

export function api(getSnapshot = createGateway()) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (req.url !== '/api/all') return next();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    if (req.method !== 'GET') {
      res.writeHead(405, { Allow: 'GET' }).end('{}');
      return;
    }
    getSnapshot()
      .then((data) => {
        const body = JSON.stringify(data);
        res.setHeader('Content-Length', Buffer.byteLength(body));
        res.end(body);
      })
      .catch(() => res.writeHead(503).end('{}'));
  };
}
