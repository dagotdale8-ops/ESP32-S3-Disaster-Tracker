import type { Snapshot, Report } from './types.ts';

// Fixed practice records. This data is never merged with either network mode.
export function demo(now: number): Snapshot {
  function quake(
    title: string,
    lat: number,
    lon: number,
    magnitude: number,
    depth: number,
    hours: number,
  ): Report {
    return {
      kind: 'quake',
      title,
      lat,
      lon,
      magnitude,
      depth,
      time: now - hours * 3600000,
      id: String(hours),
    };
  }
  const hours = (n: number) => now - 3600000 * n;
  const feed = { checkedAt: now, stale: false };
  return {
    version: 1,
    generatedAt: now,
    truncated: false,
    feeds: { USGS: feed, GDACS: feed },
    events: [
      quake('Offshore, Surigao del Norte', 9.98, 126.49, 4.7, 32, 0.2),
      {
        id: '1',
        kind: 'cyclone',
        title: 'Philippine Sea',
        lat: 16.8,
        lon: 128.2,
        time: hours(1),
        level: 'Orange',
      },
      {
        id: '2',
        kind: 'volcano',
        title: 'Mayon Volcano, Albay',
        lat: 13.26,
        lon: 123.69,
        time: hours(3),
        level: 'Green',
      },
      {
        id: '3',
        kind: 'flood',
        title: 'Pampanga River basin',
        lat: 15.02,
        lon: 120.74,
        time: hours(8),
        level: 'Orange',
      },
      quake('West of Occidental Mindoro', 12.66, 119.6, 3.8, 48, 16),
      quake('South of Davao Occidental', 5.4, 125.7, 5.1, 75, 22),
      {
        id: '4',
        kind: 'volcano',
        title: 'Kanlaon Volcano, Negros',
        lat: 10.41,
        lon: 123.13,
        time: hours(33),
        level: 'Green',
      },
      quake('Ilocos Norte', 18.41, 120.46, 4.1, 19, 47),
      {
        id: '5',
        kind: 'flood',
        title: 'Agusan River basin',
        lat: 8.2,
        lon: 125.7,
        time: hours(53),
        level: 'Green',
      },
      quake('East of Samar', 11.76, 127.05, 3.6, 12, 56),
      quake('Zamboanga Peninsula', 7.53, 122.35, 4.6, 34, 92),
      quake('Batanes Islands', 20.57, 121.94, 4.2, 40, 140),
    ],
  };
}
