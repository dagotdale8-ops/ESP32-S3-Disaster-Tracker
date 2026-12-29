import { Activity, Mountain, Tornado, Waves } from 'lucide-react';
import type { Report } from './types.ts';

export const categories = {
  quake: { label: 'Earthquakes', singular: 'Earthquake', Icon: Activity },
  volcano: { label: 'Volcanoes', singular: 'Volcano', Icon: Mountain },
  cyclone: { label: 'Tropical cyclones', singular: 'Cyclone', Icon: Tornado },
  flood: { label: 'Floods', singular: 'Flood', Icon: Waves },
};

export function keyOf(item: Report) {
  return item.kind + '-' + item.id;
}

const manilaTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Manila',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function localTime(ms: number) {
  return manilaTime.format(ms);
}

export function privateIp(ip: string) {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return false;
  const parts = ip.split('.').map(Number);
  if (parts.some((p) => p > 255) || parts.join('.') !== ip) return false;
  const [a, b] = parts;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}
