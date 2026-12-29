import { createGateway } from '../server/gateway.ts';
import { readSnapshot, sources, sourceOf } from '../src/types.ts';

const snapshot = readSnapshot(await createGateway()());
for (const name of sources) {
  const count = snapshot.events.filter((report) => sourceOf(report) === name).length;
  console.log(name, snapshot.feeds[name].stale ? 'unavailable' : 'OK', count, 'regional records');
  if (snapshot.feeds[name].stale) process.exitCode = 1;
}
console.log(Buffer.byteLength(JSON.stringify(snapshot)), 'bytes');
