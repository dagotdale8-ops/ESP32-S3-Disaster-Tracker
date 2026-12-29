import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Database, Globe2, Moon, Play, Radar, RefreshCw, Sun, X } from 'lucide-react';
import { useDisasterData, type Mode } from './hooks/useDisasterData.ts';
import { expiry, sources, week, type Source } from './types.ts';
import { localTime, privateIp } from './presentation.ts';
import StatsGrid, { type Filter } from './components/StatsGrid.tsx';
import DisasterMap from './components/DisasterMap.tsx';
import AlertFeed from './components/AlertFeed.tsx';
import Charts from './components/Charts.tsx';

export default function App() {
  const [mode, setMode] = useState<Mode>('public');
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, select] = useState<string>();
  const choose = useCallback((id: string) => select(old => old === id ? undefined : id), []);
  const [ip, setIp] = useState('');
  const [draft, setDraft] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const { data, error, loading, now, refresh } = useDisasterData(mode, ip);
  const isDemo = mode === 'demo';
  const expired = !isDemo && data && now - data.generatedAt > expiry;
  const unavailable = (source: Source) => !data || expired || !data.feeds[source].checkedAt;
  const stale = (source: Source) => !isDemo && data && (data.feeds[source].stale ||
      now - (data.feeds[source].checkedAt ?? 0) > expiry);
  const allMissing = sources.every(unavailable);
  const missing = (kind: Filter) => kind === 'all' ? allMissing : unavailable(kind === 'quake' ? 'USGS' : 'GDACS');
  const events = useMemo(() => data && !expired ? data.events.filter(item => item.time >= now - week) : [],
    [now, data, expired]);
  const shown = useMemo(() => events.filter(event => filter === 'all' || event.kind === filter), [events, filter]);
  const issue = error || (expired ? 'This snapshot has expired. Refresh to try again.' :
    sources.filter(stale).map(name => name + (unavailable(name) ? ' unavailable.' : ' delayed. Showing cached reports.')).join(' '));
  const message = loading && !data ? 'Checking sources…' : missing(filter) ? 'Reports unavailable.' :
    'No matching reports in the selected feeds. Coverage may be incomplete.';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  function switchTo(value: Mode) {
    setMode(value);
    select(undefined);
    setFilter('all');
  }

  return <>
    <header><div className="wrap header">
      <div className="brand"><span><Radar/></span>Disaster Tracker</div>
      <nav className="modes" aria-label="Data source">
        <button aria-pressed={mode === 'public'} onClick={() => switchTo('public')}><Globe2/>Public feeds</button>
        <button aria-pressed={mode === 'device'} onClick={() => {
          setDraft(ip || localStorage.getItem('esp32ip') || '');
          dialog.current?.showModal();
        }}><Cpu/>ESP32-S3</button>
        <button aria-pressed={isDemo} onClick={() => switchTo('demo')}><Play/>Demo</button>
      </nav>
      <div className="actions">
        <button title="Refresh snapshot" aria-label="Refresh snapshot" disabled={loading} onClick={refresh}>
          <RefreshCw className={loading ? 'spin' : ''}/></button>
        <button aria-label="Dark mode" title="Dark mode" aria-pressed={dark} onClick={() => setDark(!dark)}>
          {dark ? <Sun/> : <Moon/>}</button>
      </div>
    </div></header>
    <main className="wrap">
      <div className="intro">
        <div><h1>Philippines overview</h1>
          <p>Regional reports · Past 7 days · Philippine time (UTC+8)</p>
        </div>
        <div className={'state' + (isDemo || issue ? ' warn' : '')} role="status">
          <i/>{isDemo ? 'Simulation · Sample data only' : loading ? 'Checking sources…' :
            issue ? 'Data incomplete' : (mode === 'device' ? 'Relay ' + ip : 'Public feeds') + ' · ' + localTime(data!.generatedAt)}
        </div>
      </div>
      {isDemo && <div className="notice demo">Demo mode. Every event shown is fictional.</div>}
      {issue && <div className="notice" role="alert">{issue}</div>}
      {data?.truncated && <div className="notice">Results limited to the newest {events.length} reports.</div>}
      <StatsGrid events={events} filter={filter} onFilter={value => { setFilter(value); select(undefined); }} unavailable={missing}/>
      <div className="grid">
        <DisasterMap events={shown} selected={selected} choose={choose}/>
        <AlertFeed events={shown} selected={selected} choose={choose} isDemo={isDemo} message={message}/>
        {!missing(filter) && shown.length > 0 ? <Charts now={now} events={shown}/> :
          <div className="panel empty">{message}</div>}
        <section className="panel sources">
          <div className="panelHead"><h2><Database/>Data sources</h2><small>{isDemo ? 'Practice' : 'Last successful check'}</small></div>
          {isDemo ? <p>Example reports generated in your browser. Switch to Public feeds to check real sources.</p> :
            sources.map(source => <div className="source" key={source}>
              <div><a href={source === 'USGS' ? 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php' : 'https://www.gdacs.org/'}
                target="_blank" rel="noreferrer">{source}</a>
                <small>{source === 'USGS' ? 'Earthquakes · M2.5+' : 'Cyclones, volcanoes and floods'}</small></div>
              <span className={unavailable(source) || stale(source) ? 'delayed' : ''}>
                {unavailable(source) ? loading ? 'Checking…' : 'Unavailable' :
                  (stale(source) ? 'Cached · ' : '') + localTime(data!.feeds[source].checkedAt!)}
              </span>
            </div>)}
        </section>
      </div>
      <footer>For reference only. Reports can be delayed or incomplete. Follow official advisories from{' '}
        <a href="https://www.phivolcs.dost.gov.ph/">PHIVOLCS</a>, <a href="https://www.pagasa.dost.gov.ph/">PAGASA</a> and local authorities.
        <br/>Coverage uses report points within 4–22° N and 116–130° E. GDACS times indicate report updates.{' '}
        <a href="./notices/licenses.txt">Software credits</a>
      </footer>
    </main>
    <dialog ref={dialog} aria-labelledby="setup">
      <form onSubmit={e => {
        e.preventDefault();
        if (!privateIp(draft.trim())) return;
        setIp(draft.trim());
        localStorage.setItem('esp32ip', draft.trim());
        switchTo('device');
        dialog.current?.close();
      }}>
        <div className="panelHead"><h2 id="setup"><Cpu/>Connect ESP32-S3</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X/></button>
        </div>
        <p>Enter the relay IP printed in the serial monitor. Use the HTTP dashboard on the same trusted Wi-Fi network.</p>
        <label htmlFor="ip">Board IPv4 address</label>
        <input id="ip" autoFocus required placeholder="192.168.1.58" value={draft} onChange={e => setDraft(e.target.value)}/>
        {draft && !privateIp(draft.trim()) && <small>Use a private IPv4 address without a port or scheme.</small>}
        <button type="submit" disabled={!privateIp(draft.trim())}>Connect</button>
      </form>
    </dialog>
  </>;
}
