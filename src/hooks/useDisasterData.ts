import { useState, useEffect, useRef, useCallback } from 'react';
import { DisasterData, Earthquake, Volcano, Typhoon, Flood, DisasterAlert } from '../types';

// ── helpers ─────────────────────────────────────────────────────────────────

const REGIONS = [
  { name: 'Mindanao', lat: 8.0, lng: 126.0 },
  { name: 'Visayas', lat: 10.5, lng: 124.0 },
  { name: 'Luzon', lat: 15.0, lng: 121.0 },
  { name: 'Calabarzon', lat: 14.0, lng: 121.5 },
  { name: 'Davao', lat: 7.0, lng: 125.5 },
  { name: 'Eastern Samar', lat: 12.5, lng: 126.5 },
  { name: 'Bicol', lat: 13.0, lng: 123.5 },
  { name: 'Western Visayas', lat: 11.0, lng: 122.5 },
];

function rand(min: number, max: number) { return Math.random() * (max - min) + min; }
function randInt(min: number, max: number) { return Math.floor(rand(min, max)); }

function buildAlerts(
  earthquakes: Earthquake[],
  volcanoes: Volcano[],
  typhoons: Typhoon[],
  floods: Flood[],
): DisasterAlert[] {
  const alerts: DisasterAlert[] = [];

  earthquakes.slice(0, 6).forEach(eq => {
    if (eq.magnitude >= 5) {
      alerts.push({
        type: 'earthquake',
        title: `Magnitude ${eq.magnitude} — ${eq.region}`,
        location: eq.region,
        time: eq.time,
        severity: eq.magnitude >= 6 ? 'critical' : 'warning',
        description: `Depth: ${eq.depth} km`,
      });
    }
  });

  volcanoes.forEach(vol => {
    if (vol.alertLevel >= 2) {
      alerts.push({
        type: 'volcano',
        title: `Alert Level ${vol.alertLevel} — ${vol.name}`,
        location: vol.name,
        time: new Date(),
        severity: vol.alertLevel >= 3 ? 'critical' : 'warning',
        description: `Status: ${vol.status}`,
      });
    }
  });

  typhoons.forEach(typh => {
    alerts.push({
      type: 'typhoon',
      title: `Signal No. ${typh.category} — ${typh.name}`,
      location: 'Eastern Philippines',
      time: new Date(),
      severity: typh.category >= 4 ? 'critical' : 'warning',
      description: `Wind: ${typh.windSpeed} km/h  |  Pressure: ${typh.pressure} hPa`,
    });
  });

  floods.forEach(flood => {
    if (flood.intensity !== 'Low') {
      alerts.push({
        type: 'flood',
        title: `${flood.intensity} Flood — ${flood.province}`,
        location: flood.province,
        time: new Date(),
        severity: flood.intensity === 'High' ? 'warning' : 'info',
        description: `Affected areas: ${flood.affectedAreas}`,
      });
    }
  });

  return alerts.sort((a, b) => b.time.getTime() - a.time.getTime());
}

// ── mock data (used when not connected to ESP32) ─────────────────────────────

function makeMockData(): DisasterData {
  const earthquakes: Earthquake[] = Array.from({ length: 20 }, (_, i) => {
    const region = REGIONS[randInt(0, REGIONS.length)];
    const magnitude = parseFloat(rand(1, 7).toFixed(1));
    const time = new Date(Date.now() - rand(0, 86_400_000));
    return {
      id: `eq-sim-${i}`,
      magnitude,
      depth: randInt(10, 600),
      region: region.name,
      lat: region.lat + rand(-1, 1),
      lng: region.lng + rand(-1, 1),
      time,
      timestamp: time.toLocaleTimeString(),
    };
  }).sort((a, b) => b.time.getTime() - a.time.getTime());

  const volcanoes: Volcano[] = [
    { name: 'Mayon Volcano',   lat: 13.2554, lng: 123.6853, alertLevel: 1, status: 'Normal' },
    { name: 'Taal Volcano',    lat: 14.0352, lng: 120.9930, alertLevel: 2, status: 'Elevated' },
    { name: 'Kanlaon Volcano', lat: 10.4006, lng: 123.1311, alertLevel: 1, status: 'Normal' },
    { name: 'Bulusan Volcano', lat: 12.8006, lng: 124.0514, alertLevel: 2, status: 'Elevated' },
    { name: 'Pinatubo',        lat: 15.1381, lng: 120.3496, alertLevel: 1, status: 'Normal' },
  ];

  const typhoons: Typhoon[] = [
    { name: 'Typhoon Ambo',   lat: 13.5, lng: 130.0, windSpeed: 120, pressure: 960, category: 3 },
    { name: 'Typhoon Berina', lat: 16.0, lng: 128.0, windSpeed: 100, pressure: 975, category: 2 },
  ];

  const floods: Flood[] = [
    { province: 'Metro Manila', intensity: 'High',     affectedAreas: 12 },
    { province: 'Quezon',       intensity: 'Moderate', affectedAreas: 5 },
    { province: 'Laguna',       intensity: 'High',     affectedAreas: 8 },
    { province: 'Cavite',       intensity: 'Moderate', affectedAreas: 3 },
  ];

  return {
    earthquakes,
    volcanoes,
    typhoons,
    floods,
    alerts: buildAlerts(earthquakes, volcanoes, typhoons, floods),
    lastUpdated: new Date(),
  };
}

// ── parse ESP32 JSON payload ─────────────────────────────────────────────────

function parsePayload(payload: any): DisasterData {
  const earthquakes: Earthquake[] = (payload.earthquakes ?? []).map((e: any, i: number) => {
    const time = new Date((e.timestamp ?? 0) * 1000);
    return {
      id: `eq-${i}`,
      magnitude: Number(e.magnitude),
      depth: Number(e.depth),
      region: String(e.region),
      lat: Number(e.latitude),
      lng: Number(e.longitude),
      time,
      timestamp: e.time ?? time.toLocaleTimeString(),
    };
  });

  const volcanoes: Volcano[] = (payload.volcanoes ?? []).map((v: any) => ({
    name: String(v.name),
    lat: Number(v.latitude),
    lng: Number(v.longitude),
    alertLevel: Number(v.alertLevel),
    status: String(v.status),
  }));

  const typhoons: Typhoon[] = (payload.typhoons ?? []).map((t: any) => ({
    name: String(t.name),
    lat: Number(t.latitude),
    lng: Number(t.longitude),
    windSpeed: Number(t.windSpeed),
    pressure: Number(t.pressure),
    category: Number(t.category),
  }));

  const floods: Flood[] = (payload.floods ?? []).map((f: any) => ({
    province: String(f.province),
    intensity: (String(f.intensity) || 'Moderate') as Flood['intensity'],
    affectedAreas: Number(f.affectedAreas),
  }));

  return {
    earthquakes,
    volcanoes,
    typhoons,
    floods,
    alerts: buildAlerts(earthquakes, volcanoes, typhoons, floods),
    lastUpdated: new Date(),
  };
}

// ── detect whether we're running on the ESP32 itself ────────────────────────

function detectEsp32Host(): string | null {
  const { hostname, port } = window.location;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  // Vite dev server uses port 5173 by default
  const isDevServer = port === '5173' || port === '5174' || port === '3000';
  if (isLocal || isDevServer) return null;
  return hostname; // e.g. "192.168.1.58"
}

// ── public hook ──────────────────────────────────────────────────────────────

export interface UseDisasterDataResult {
  data: DisasterData;
  connected: boolean;
  esp32Host: string | null;
  refresh: () => void;
  setManualIp: (ip: string) => void;
}

export function useDisasterData(): UseDisasterDataResult {
  const autoHost = detectEsp32Host();
  const [manualIp, setManualIp] = useState<string>(
    () => localStorage.getItem('esp32ip') ?? '',
  );

  // Resolved host: auto-detected > manual override > null (simulation)
  const host = autoHost ?? (manualIp.trim() || null);

  const [data, setData] = useState<DisasterData>(() => makeMockData());
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── REST fetch from ESP32 ──────────────────────────────────────────────────
  const fetchFromEsp32 = useCallback(async (h: string) => {
    try {
      const res = await fetch(`http://${h}/api/all`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return;
      const json = await res.json();
      setData(parsePayload(json));
    } catch {
      // network error — let simulation continue
    }
  }, []);

  // ── simulation refresh ─────────────────────────────────────────────────────
  const refresh = useCallback(() => {
    if (!connected) setData(makeMockData());
    if (host) fetchFromEsp32(host);
  }, [connected, host, fetchFromEsp32]);

  // ── WebSocket lifecycle ────────────────────────────────────────────────────
  useEffect(() => {
    if (!host) {
      setConnected(false);
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }

    // Initial data fetch via REST so the map populates immediately
    fetchFromEsp32(host);

    const ws = new WebSocket(`ws://${host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      // Clear simulation poll when WS connects
      if (pollRef.current) clearInterval(pollRef.current);
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data as string);
        if (payload.type === 'update') setData(parsePayload(payload));
      } catch {
        // ignore malformed frame
      }
    };

    ws.onerror = () => setConnected(false);

    ws.onclose = () => {
      setConnected(false);
      // Fall back to REST polling every 60 s when WS drops
      if (host) {
        pollRef.current = setInterval(() => fetchFromEsp32(host), 60_000);
      }
    };

    return () => {
      ws.close();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [host, fetchFromEsp32]);

  // ── simulation auto-refresh when not on ESP32 ─────────────────────────────
  useEffect(() => {
    if (host) return; // live ESP32 handles updates
    const id = setInterval(() => setData(makeMockData()), 15_000);
    return () => clearInterval(id);
  }, [host]);

  const handleSetManualIp = useCallback((ip: string) => {
    localStorage.setItem('esp32ip', ip);
    setManualIp(ip);
  }, []);

  return { data, connected, esp32Host: host, refresh, setManualIp: handleSetManualIp };
}
