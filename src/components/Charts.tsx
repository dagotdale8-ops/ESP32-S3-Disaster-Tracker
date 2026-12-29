import { BarChart3 } from 'lucide-react';
import type { Report } from '../types.ts';

export default function Charts({ events, now }: { events: Report[], now: number }) {
  const counts = Array<number>(7).fill(0);
  for (const item of events) {
    const age = Math.max(0, Math.floor((now - item.time) / 86400000));
    if (age < 7) counts[6-age]++;
  }
  const max = Math.max(1, ...counts);
  return <section className="panel trend">
    <div className="panelHead"><h2><BarChart3/>Report history</h2><small>Rolling 24-hour periods</small></div>
    <div className="bars">{counts.map((n,i) => <div key={i} className="column">
      <b>{n}</b>
      <span style={{ height: (n ? 4 + 44*n/max : 2) + 'px' }}/>
      <small>{i === 6 ? 'Last 24h' : (7-i) + '–' + (6-i) + 'd'}</small>
    </div>)}</div>
  </section>;
}
