import { useState, useEffect, useRef, useCallback } from 'react';
import { DisasterData, Earthquake, Volcano, Typhoon, Flood, DisasterAlert } from '../types';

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

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function randInt(min: number, max: number) {
  return Math.floor(rand(min, max));
}

function generateEarthquakes(count = 20): Earthquake[] {
  const list: Earthquake[] = [];
  for (let i = 0; i < count; i++) {
    const region = REGIONS[randInt(0, REGIONS.length)];
    const magnitude = parseFloat(rand(1, 7).toFixed(1));
    const time = new Date(Date.now() - rand(0, 86400000));
    list.push({
      id: `eq-${Date.now()}-${i}`,
      magnitude,
      depth: randInt(10, 600),
      region: region.name,
      lat: region.lat + rand(-1, 1),
      lng: region.lng + rand(-1, 1),
      time,
      timestamp: time.toLocaleTimeString(),
    });
  }
  return list.sort((a, b) => b.time.getTime() - a.time.getTime());
}

const STATIC_VOLCANOES: Volcano[] = [
  { name: 'Mayon Volcano', lat: 13.2554, lng: 123.6853, alertLevel: 1, status: 'Normal' },
  { name: 'Taal Volcano', lat: 14.0352, lng: 120.993, alertLevel: 2, status: 'Elevated' },
  { name: 'Kanlaon Volcano', lat: 10.4006, lng: 123.1311, alertLevel: 1, status: 'Normal' },
  { name: 'Bulusan Volcano', lat: 12.8006, lng: 124.0514, alertLevel: 2, status: 'Elevated' },
  { name: 'Pinatubo Volcano', lat: 15.1381, lng: 120.3496, alertLevel: 1, status: 'Normal' },
];

const STATIC_TYPHOONS: Typhoon[] = [
  { name: 'Typhoon Ambo', lat: 13.5, lng: 130.0, windSpeed: 120, pressure: 960, category: 3 },
  { name: 'Typhoon Berina', lat: 16.0, lng: 128.0, windSpeed: 100, pressure: 975, category: 2 },
];

const STATIC_FLOODS: Flood[] = [
  { province: 'Metro Manila', intensity: 'High', affectedAreas: 12 },
  { province: 'Quezon', intensity: 'Moderate', affectedAreas: 5 },
  { province: 'Laguna', intensity: 'High', affectedAreas: 8 },
  { province: 'Cavite', intensity: 'Moderate', affectedAreas: 3 },
];

function buildAlerts(
  earthquakes: Earthquake[],
  volcanoes: Volcano[],
  typhoons: Typhoon[],
  floods: Flood[]
): DisasterAlert[] {
  const alerts: DisasterAlert[] = [];

  earthquakes.slice(0, 5).forEach(eq => {
    if (eq.magnitude >= 5) {
      alerts.push({
        type: 'earthquake',
        title: `Magnitude ${eq.magnitude} - ${eq.region}`,
        location: eq.region,
        time: eq.time,
        severity: eq.magnitude >= 6 ? 'critical' : 'warning',
        description: `Depth: ${eq.depth}km`,
      });
    }
  });

  volcanoes.forEach(vol => {
    if (vol.alertLevel >= 2) {
      alerts.push({
        type: 'volcano',
        title: `Alert Level ${vol.alertLevel} - ${vol.name}`,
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
      title: `Signal No. ${typh.category} - ${typh.name}`,
      location: 'Eastern Philippines',
      time: new Date(),
      severity: typh.category >= 4 ? 'critical' : 'warning',
      description: `Wind: ${typh.windSpeed} km/h | Pressure: ${typh.pressure} hPa`,
    });
  });

  floods.forEach(flood => {
    if (flood.intensity !== 'Low') {
      alerts.push({
        type: 'flood',
        title: `${flood.intensity} Flood - ${flood.province}`,
        location: flood.province,
        time: new Date(),
        severity: flood.intensity === 'High' ? 'warning' : 'info',
        description: `Affected areas: ${flood.affectedAreas}`,
      });
    }
  });

  return alerts.sort((a, b) => b.time.getTime() - a.time.getTime());
}

function buildMockData(): DisasterData {
  const earthquakes = generateEarthquakes(20);
  const volcanoes = STATIC_VOLCANOES;
  const typhoons = STATIC_TYPHOONS;
  const floods = STATIC_FLOODS;
  return {
    earthquakes,
    volcanoes,
    typhoons,
    floods,
    alerts: buildAlerts(earthquakes, volcanoes, typhoons, floods),
    lastUpdated: new Date(),
  };
}

export function useDisasterData(esp32Ip?: string) {
  const [data, setData] = useState<DisasterData>(() => buildMockData());
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const refresh = useCallback(() => {
    if (!connected) {
      setData(buildMockData());
    }
  }, [connected]);

  useEffect(() => {
    if (!esp32Ip) return;

    const ws = new WebSocket(`ws://${esp32Ip}/ws`);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'update') {
          const eqs: Earthquake[] = (payload.earthquakes || []).map((e: any, i: number) => ({
            id: `eq-ws-${i}`,
            magnitude: e.magnitude,
            depth: e.depth,
            region: e.region,
            lat: e.latitude,
            lng: e.longitude,
            time: new Date(e.timestamp * 1000),
            timestamp: new Date(e.timestamp * 1000).toLocaleTimeString(),
          }));
          const vols: Volcano[] = (payload.volcanoes || []).map((v: any) => ({
            name: v.name,
            lat: v.latitude,
            lng: v.longitude,
            alertLevel: v.alertLevel,
            status: v.status,
          }));
          const typhs: Typhoon[] = (payload.typhoons || []).map((t: any) => ({
            name: t.name,
            lat: t.latitude,
            lng: t.longitude,
            windSpeed: t.windSpeed,
            pressure: t.pressure,
            category: t.category,
          }));
          const flds: Flood[] = (payload.floods || []).map((f: any) => ({
            province: f.province,
            intensity: f.intensity as Flood['intensity'],
            affectedAreas: f.affectedAreas,
          }));
          setData({
            earthquakes: eqs,
            volcanoes: vols,
            typhoons: typhs,
            floods: flds,
            alerts: buildAlerts(eqs, vols, typhs, flds),
            lastUpdated: new Date(),
          });
        }
      } catch {
        // ignore malformed messages
      }
    };

    return () => {
      ws.close();
    };
  }, [esp32Ip]);

  // Auto-refresh mock data every 15 s when not connected to ESP32
  useEffect(() => {
    const id = setInterval(refresh, 15000);
    return () => clearInterval(id);
  }, [refresh]);

  return { data, connected, refresh };
}
