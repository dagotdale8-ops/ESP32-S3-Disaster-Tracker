import { Database } from 'lucide-react';
import { localTime } from '../presentation.ts';
import { sources, type Snapshot } from '../types.ts';

const providers = {
  USGS: {
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php',
    coverage: 'Earthquakes · M2.5+',
  },
  GDACS: { url: 'https://www.gdacs.org/', coverage: 'Cyclones, volcanoes and floods' },
};

interface Props {
  feeds: Snapshot['feeds'];
  loading: boolean;
  isDemo: boolean;
}

export default function SourcePanel({ feeds, loading, isDemo }: Props) {
  return (
    <section className="panel sources">
      <div className="panelHead">
        <h2>
          <Database />
          Data sources
        </h2>
        <small>{isDemo ? 'Simulated' : 'Last successful check'}</small>
      </div>
      {sources.map((source) => {
        const { url, coverage } = providers[source];
        const { checkedAt, stale } = feeds[source];
        let status = loading ? 'Checking…' : 'Unavailable';
        if (checkedAt) status = (stale ? 'Cached · ' : '') + localTime(checkedAt);
        return (
          <div className="source" key={source}>
            <div>
              <a href={url} target="_blank" rel="noreferrer">
                {source}
              </a>
              <small>{coverage}</small>
            </div>
            <span className={stale ? 'delayed' : ''}>{isDemo ? 'Sample data' : status}</span>
          </div>
        );
      })}
    </section>
  );
}
