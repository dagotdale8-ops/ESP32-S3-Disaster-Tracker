import React, { useState, useEffect } from 'react';
import { AlertTriangle, Moon, Sun, Wifi, WifiOff, RefreshCw, Settings, X } from 'lucide-react';
import { useDisasterData } from './hooks/useDisasterData';
import StatsGrid from './components/StatsGrid';
import AlertFeed from './components/AlertFeed';
import DisasterMap from './components/DisasterMap';
import Charts from './components/Charts';

type NavSection = 'dashboard' | 'earthquakes' | 'volcanoes' | 'typhoons' | 'floods';

export default function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') === 'dark');
  const [section, setSection] = useState<NavSection>('dashboard');
  const [showSettings, setShowSettings] = useState(false);
  const [ipDraft, setIpDraft] = useState('');

  const { data, connected, esp32Host, refresh, setManualIp } = useDisasterData();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  function openSettings() {
    setIpDraft(localStorage.getItem('esp32ip') ?? '');
    setShowSettings(true);
  }

  function saveIp() {
    setManualIp(ipDraft.trim());
    setShowSettings(false);
  }

  const criticalAlert = data.alerts.find(a => a.severity === 'critical');

  const connectionLabel = connected
    ? `Live — ${esp32Host}`
    : esp32Host
      ? `Reconnecting (${esp32Host})…`
      : 'Simulation mode';

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-950 transition-colors duration-300">

      {/* ===== HEADER ===== */}
      <header className="bg-gradient-to-r from-blue-900 to-blue-700 text-white shadow-lg sticky top-0 z-50">
        <div className="max-w-screen-2xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-lg leading-tight shrink-0">
            <AlertTriangle size={22} className="text-red-300 shrink-0" />
            <span>Philippines Emergency Operations Center</span>
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            {(['dashboard', 'earthquakes', 'volcanoes', 'typhoons', 'floods'] as NavSection[]).map(s => (
              <button
                key={s}
                onClick={() => setSection(s)}
                className={`px-3 py-1.5 rounded-lg text-sm capitalize transition-colors ${
                  section === s
                    ? 'bg-white/30 font-semibold border border-white/60'
                    : 'bg-white/10 hover:bg-white/20 border border-white/20'
                }`}
              >
                {s}
              </button>
            ))}

            {/* Only show settings when on a dev machine (host=null means no auto-detect) */}
            <button
              onClick={openSettings}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 transition-colors"
              title="Configure ESP32 IP"
            >
              <Settings size={16} />
            </button>

            <button
              onClick={refresh}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 transition-colors"
              title="Refresh data"
            >
              <RefreshCw size={16} />
            </button>

            <button
              onClick={() => setDarkMode(d => !d)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 transition-colors"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <span className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-full bg-white/10 border border-white/20 whitespace-nowrap">
              {connected
                ? <Wifi size={13} className="text-emerald-300 shrink-0" />
                : <WifiOff size={13} className="text-amber-300 shrink-0" />
              }
              {connectionLabel}
            </span>
          </nav>
        </div>
      </header>

      {/* ===== CRITICAL ALERT BANNER ===== */}
      {criticalAlert && (
        <div className="bg-red-600 text-white px-4 py-2.5 text-sm font-medium flex items-center gap-2">
          <AlertTriangle size={16} className="shrink-0 animate-pulse" />
          <span>
            <strong>CRITICAL:</strong> {criticalAlert.title} — {criticalAlert.location}
          </span>
        </div>
      )}

      {/* ===== SETTINGS MODAL ===== */}
      {showSettings && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-800 dark:text-white">ESP32 Connection</h2>
              <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>

            {esp32Host && !localStorage.getItem('esp32ip') ? (
              <div className="text-sm text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg px-4 py-3 mb-4">
                Auto-connected to <strong>{esp32Host}</strong> (page served from ESP32).
                No manual IP needed.
              </div>
            ) : (
              <>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  When running on a PC browser, enter the ESP32-S3 IP to receive live data.
                  Leave blank to use simulation mode.
                </p>
                <input
                  type="text"
                  value={ipDraft}
                  onChange={e => setIpDraft(e.target.value)}
                  placeholder="e.g. 192.168.1.58"
                  className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-800 dark:text-white mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </>
            )}

            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 rounded-lg text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveIp}
                className="px-4 py-2 rounded-lg text-sm bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Connect
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MAIN CONTENT ===== */}
      <main className="max-w-screen-2xl mx-auto px-4 py-6">

        <StatsGrid data={data} />

        {section === 'dashboard' && (
          <>
            <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-5 mb-6">
              <DisasterMap
                earthquakes={data.earthquakes}
                volcanoes={data.volcanoes}
                typhoons={data.typhoons}
              />
              <AlertFeed alerts={data.alerts} connected={connected} />
            </div>
            <Charts data={data} />
          </>
        )}

        {section === 'earthquakes' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 font-semibold text-gray-700 dark:text-gray-200">
              Recent Earthquakes — {data.earthquakes.length} events
            </div>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900 text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  <tr>
                    {['Magnitude', 'Region', 'Depth (km)', 'Time'].map(h => (
                      <th key={h} className="px-4 py-3 text-left">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {data.earthquakes.map(eq => (
                    <tr key={eq.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                      <td className="px-4 py-3">
                        <span
                          className="font-bold px-2 py-0.5 rounded-full text-white text-xs"
                          style={{ background: eq.magnitude >= 6 ? '#ef4444' : eq.magnitude >= 5 ? '#f59e0b' : eq.magnitude >= 3 ? '#eab308' : '#10b981' }}
                        >
                          M{eq.magnitude.toFixed(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{eq.region}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{eq.depth}</td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-xs">{eq.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'volcanoes' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.volcanoes.map(vol => (
              <div
                key={vol.name}
                className={`bg-white dark:bg-gray-800 border rounded-xl p-5 shadow-sm ${
                  vol.alertLevel >= 3
                    ? 'border-red-400 dark:border-red-600'
                    : vol.alertLevel >= 2
                      ? 'border-amber-400 dark:border-amber-600'
                      : 'border-gray-200 dark:border-gray-700'
                }`}
              >
                <div className="font-bold text-gray-800 dark:text-white mb-2">{vol.name}</div>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full text-white ${vol.alertLevel >= 3 ? 'bg-red-500' : vol.alertLevel >= 2 ? 'bg-amber-500' : 'bg-emerald-500'}`}>
                  Alert Level {vol.alertLevel}
                </span>
                <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">Status: {vol.status}</div>
                <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                  {vol.lat.toFixed(4)}°N, {vol.lng.toFixed(4)}°E
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'typhoons' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.typhoons.length === 0 && (
              <p className="text-gray-400 dark:text-gray-500 col-span-full text-center py-12">No active typhoons</p>
            )}
            {data.typhoons.map(typh => (
              <div key={typh.name} className="bg-white dark:bg-gray-800 border border-cyan-300 dark:border-cyan-700 rounded-xl p-5 shadow-sm">
                <div className="font-bold text-gray-800 dark:text-white text-lg mb-3">{typh.name}</div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-0.5">Category</div>
                    <div className="font-bold text-cyan-600 dark:text-cyan-400 text-xl">{typh.category}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-0.5">Wind Speed</div>
                    <div className="font-semibold text-gray-700 dark:text-gray-200">{typh.windSpeed} km/h</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-0.5">Pressure</div>
                    <div className="font-semibold text-gray-700 dark:text-gray-200">{typh.pressure} hPa</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-0.5">Position</div>
                    <div className="text-gray-600 dark:text-gray-300 text-xs">{typh.lat}°N, {typh.lng}°E</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'floods' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.floods.map(flood => (
              <div
                key={flood.province}
                className={`bg-white dark:bg-gray-800 border rounded-xl p-5 shadow-sm ${flood.intensity === 'High' ? 'border-blue-500 dark:border-blue-600' : 'border-gray-200 dark:border-gray-700'}`}
              >
                <div className="font-bold text-gray-800 dark:text-white mb-2">{flood.province}</div>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full text-white ${flood.intensity === 'High' ? 'bg-blue-600' : flood.intensity === 'Moderate' ? 'bg-blue-400' : 'bg-emerald-500'}`}>
                  {flood.intensity}
                </span>
                <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                  Affected areas: <span className="font-semibold text-gray-700 dark:text-gray-200">{flood.affectedAreas}</span>
                </div>
              </div>
            ))}
          </div>
        )}

      </main>

      {/* ===== FOOTER ===== */}
      <footer className="border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-400 dark:text-gray-500 text-xs px-4 py-3">
        <div className="max-w-screen-2xl mx-auto flex justify-between items-center flex-wrap gap-2">
          <span>© 2026 Philippines Emergency Operations Center — Real-time Disaster Monitoring</span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Last updated: {data.lastUpdated.toLocaleTimeString()}
          </span>
        </div>
      </footer>
    </div>
  );
}
