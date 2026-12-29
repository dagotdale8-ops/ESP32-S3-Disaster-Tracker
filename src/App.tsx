import { useCallback, useEffect, useMemo, useState } from 'react';
import { Globe2, Moon, Play, RefreshCw, Sun } from 'lucide-react';
import { useDisasterData, type Connection } from './hooks/useDisasterData.ts';
import { currentReports, type Filter } from './dashboard.ts';
import { sources } from './types.ts';
import { localTime } from './presentation.ts';
import ReportFilters from './components/ReportFilters.tsx';
import DisasterMap from './components/DisasterMap.tsx';
import ReportList from './components/ReportList.tsx';
import ReportHistory from './components/ReportHistory.tsx';
import SourcePanel from './components/SourcePanel.tsx';
import DeviceDialog from './components/DeviceDialog.tsx';

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, select] = useState<string>();
  const choose = useCallback((id: string) => select((old) => (old === id ? undefined : id)), []);
  const { data, error, loading, now, refresh, connection, connect } = useDisasterData();
  const { mode } = connection;
  const isDemo = mode === 'demo';
  const { events, feeds, expired, unavailable } = useMemo(
    () => currentReports(data, now),
    [data, now],
  );
  const shown = useMemo(
    () => (filter === 'all' ? events : events.filter((item) => item.kind === filter)),
    [events, filter],
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  function changeFilter(value: Filter) {
    setFilter(value);
    select(undefined);
  }
  function switchTo(next: Connection) {
    connect(next);
    changeFilter('all');
  }

  function statusText() {
    if (isDemo) return 'Demo mode · Every event shown is fictional';
    if (loading) return 'Checking sources…';
    if (!data || expired) return 'Snapshot unavailable';
    const name = connection.mode === 'device' ? 'Relay ' + connection.ip : 'Snapshot';
    return name + ' · ' + localTime(data.generatedAt);
  }

  function warning() {
    if (error) return error;
    if (expired) return 'This snapshot has expired. Refresh to try again.';
    if (isDemo || !data) return '';
    return sources
      .filter((name) => feeds[name].stale)
      .map((name) =>
        feeds[name].checkedAt ? name + ' delayed. Showing cached reports.' : name + ' unavailable.',
      )
      .join(' ');
  }

  const issue = warning();
  let message = 'No matching reports in this seven-day window. Coverage may be incomplete.';
  if (unavailable(filter)) message = loading ? 'Checking sources…' : 'Reports unavailable.';

  return (
    <>
      <header>
        <div className="wrap header">
          <div className="brand">
            <img src="./mark.svg" alt="" width="38" height="38" />
            Disaster Tracker
          </div>
          <nav className="modes" aria-label="Data source">
            <button aria-pressed={mode === 'public'} onClick={() => switchTo({ mode: 'public' })}>
              <Globe2 />
              Public feeds
            </button>
            <DeviceDialog
              active={mode === 'device'}
              onConnect={(ip) => switchTo({ mode: 'device', ip })}
            />
            <button aria-pressed={isDemo} onClick={() => switchTo({ mode: 'demo' })}>
              <Play />
              Demo
            </button>
          </nav>
          <div className="actions">
            <button
              title="Refresh snapshot"
              aria-label="Refresh snapshot"
              disabled={loading}
              onClick={refresh}
            >
              <RefreshCw className={loading ? 'spin' : ''} />
            </button>
            <button
              aria-label="Dark mode"
              title="Dark mode"
              aria-pressed={dark}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>Philippines overview</h1>
            <p>Past 7 days · Philippine time (UTC+8)</p>
          </div>
          <div className={'state' + (isDemo || issue ? ' warn' : '')} role="status">
            <i />
            {statusText()}
          </div>
        </div>
        {issue && (
          <div className="notice" role="alert">
            {issue}
          </div>
        )}
        {data?.truncated && !expired && (
          <div className="notice">Results limited to the newest {events.length} reports.</div>
        )}
        <ReportFilters
          events={events}
          filter={filter}
          onFilter={changeFilter}
          unavailable={unavailable}
        />
        <div className="grid">
          <DisasterMap events={shown} selected={selected} choose={choose} dark={dark} />
          <ReportList
            events={shown}
            selected={selected}
            choose={choose}
            isDemo={isDemo}
            message={message}
          />
          <ReportHistory now={now} events={shown} unavailable={unavailable(filter)} />
          <SourcePanel feeds={feeds} isDemo={isDemo} loading={loading} />
        </div>
        <footer>
          For reference only. Reports can be delayed or incomplete. Follow official advisories from{' '}
          <a href="https://www.phivolcs.dost.gov.ph/">PHIVOLCS</a>,{' '}
          <a href="https://www.pagasa.dost.gov.ph/">PAGASA</a> and local authorities.
          <br />
          Coverage uses report points within 4–22° N and 116–130° E. GDACS times indicate report
          updates. <a href="./notices/licenses.txt">Software credits</a>
        </footer>
      </main>
    </>
  );
}
