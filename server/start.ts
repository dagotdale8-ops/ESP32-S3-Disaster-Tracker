import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import sirv from 'sirv';
import { api } from './gateway.ts';

const lan = process.argv.includes('--lan');
const port = Number(process.env.PORT ?? 4173);
const files = sirv('dist', { dev: false });
const handle = api();
createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  handle(req, res, () => files(req, res));
}).listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Dashboard: http://127.0.0.1:' + port);
  if (lan)
    for (const entries of Object.values(networkInterfaces())) {
      for (const address of entries ?? [])
        if (address.family === 'IPv4' && !address.internal) {
          console.log('LAN feed: http://' + address.address + ':' + port + '/api/all');
        }
    }
});
