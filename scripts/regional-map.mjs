// Derive a small offline reference layer from Natural Earth's 1:10m coastline.
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
const atlas = JSON.parse(readFileSync('node_modules/world-atlas/countries-10m.json', 'utf8'));
const result = [];
const point = (n, min, max) => Math.max(min, Math.min(max, Math.round(n * 1000) / 1000));
for (const country of feature(atlas, atlas.objects.countries).features) {
  const { type, coordinates } = country.geometry;
  for (const [outer] of type === 'Polygon' ? [coordinates] : coordinates) {
    if (!outer.some(([x, y]) => x > 95 && x < 151 && y > -9 && y < 36)) continue;
    const line = [];
    for (const [x, y] of outer) {
      const next = [point(y, -10, 37), point(x, 94, 152)];
      const last = line.at(-1);
      if (!last || Math.hypot(next[0] - last[0], next[1] - last[1]) > 0.023) line.push(next);
    }
    if (line.length >= 4) result.push([country.id === '608', line]);
  }
}
writeFileSync('public/coast.json', JSON.stringify(result) + '\n');
