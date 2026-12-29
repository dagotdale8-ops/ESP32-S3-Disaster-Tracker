import { BarChart3 } from 'lucide-react';
import type { Report } from '../types.ts';
import { dailyCounts } from '../dashboard.ts';

export default function ReportHistory({
  events,
  now,
  unavailable,
}: {
  events: Report[];
  now: number;
  unavailable: boolean;
}) {
  const counts = dailyCounts(events, now);
  const max = Math.max(1, ...counts);
  return (
    <section className="panel trend">
      <div className="panelHead">
        <h2>
          <BarChart3 />
          Report history
        </h2>
        <small>Rolling 24-hour periods</small>
      </div>
      {unavailable ? (
        <p className="empty">History will appear when the feed is available.</p>
      ) : (
        <div className="bars">
          {counts.map((n, i) => (
            <div key={i} className="column">
              <b>{n}</b>
              <span style={{ height: (n ? 4 + (44 * n) / max : 2) + 'px' }} />
              <small>{i === 6 ? 'Last 24h' : 7 - i + '–' + (6 - i) + 'd'}</small>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
