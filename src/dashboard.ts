import {
  day,
  expiry,
  maxFeedAge,
  sourceOf,
  week,
  type FeedState,
  type Kind,
  type Report,
  type Snapshot,
} from './types.ts';

export type Filter = 'all' | Kind;

function feedStatus(feed: FeedState | undefined, now: number): FeedState {
  if (!feed?.checkedAt || now - feed.checkedAt > maxFeedAge) {
    return { checkedAt: null, stale: true };
  }
  return { checkedAt: feed.checkedAt, stale: feed.stale || now - feed.checkedAt > expiry };
}

// A relay can hold a valid snapshot after one provider's cache has expired.
export function currentReports(snapshot: Snapshot | undefined, now: number) {
  const expired = !!snapshot && now - snapshot.generatedAt > expiry;
  const data = expired ? undefined : snapshot;
  const feeds = {
    USGS: feedStatus(data?.feeds.USGS, now),
    GDACS: feedStatus(data?.feeds.GDACS, now),
  };
  const events =
    data?.events.filter(
      (report) => report.time >= now - week && feeds[sourceOf(report)].checkedAt !== null,
    ) ?? [];

  function unavailable(filter: Filter) {
    if (filter === 'all') return !feeds.USGS.checkedAt && !feeds.GDACS.checkedAt;
    return !feeds[filter === 'quake' ? 'USGS' : 'GDACS'].checkedAt;
  }

  return { expired, events, feeds, unavailable };
}

export function dailyCounts(events: Report[], now: number) {
  const counts = Array<number>(7).fill(0);
  for (const item of events) {
    const age = Math.max(0, now - item.time);
    if (age <= week) counts[Math.max(0, 6 - Math.floor(age / day))]++;
  }
  return counts;
}
