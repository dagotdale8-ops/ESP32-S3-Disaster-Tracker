import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Earthquake, Volcano, Typhoon } from '../types';

// Fix missing default marker icons when bundled with Vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface Props {
  earthquakes: Earthquake[];
  volcanoes: Volcano[];
  typhoons: Typhoon[];
}

function getMagnitudeColor(mag: number) {
  if (mag >= 6) return '#ef4444';
  if (mag >= 5) return '#f59e0b';
  if (mag >= 3) return '#eab308';
  return '#10b981';
}

export default function DisasterMap({ earthquakes, volcanoes, typhoons }: Props) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const eqLayerRef = useRef<L.LayerGroup | null>(null);
  const volLayerRef = useRef<L.LayerGroup | null>(null);
  const typhLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, { zoomControl: true }).setView([12.8797, 121.774], 6);
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    eqLayerRef.current = L.layerGroup().addTo(map);
    volLayerRef.current = L.layerGroup().addTo(map);
    typhLayerRef.current = L.layerGroup().addTo(map);

    L.control.layers(
      {},
      {
        Earthquakes: eqLayerRef.current,
        Volcanoes: volLayerRef.current,
        Typhoons: typhLayerRef.current,
      },
      { collapsed: true }
    ).addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update earthquake markers
  useEffect(() => {
    if (!eqLayerRef.current) return;
    eqLayerRef.current.clearLayers();
    earthquakes.forEach(eq => {
      L.circleMarker([eq.lat, eq.lng], {
        radius: Math.max(eq.magnitude * 2.5, 4),
        fillColor: getMagnitudeColor(eq.magnitude),
        color: '#fff',
        weight: 1,
        opacity: 1,
        fillOpacity: 0.8,
      })
        .bindPopup(
          `<b>Earthquake</b><br/>Magnitude: <b>${eq.magnitude}</b><br/>Region: ${eq.region}<br/>Depth: ${eq.depth} km<br/>Time: ${eq.timestamp}`
        )
        .addTo(eqLayerRef.current!);
    });
  }, [earthquakes]);

  // Update volcano markers
  useEffect(() => {
    if (!volLayerRef.current) return;
    volLayerRef.current.clearLayers();
    volcanoes.forEach(vol => {
      L.circleMarker([vol.lat, vol.lng], {
        radius: 9,
        fillColor: '#8b5cf6',
        color: '#fff',
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<b>${vol.name}</b><br/>Alert Level: <b>${vol.alertLevel}</b><br/>Status: ${vol.status}`
        )
        .addTo(volLayerRef.current!);
    });
  }, [volcanoes]);

  // Update typhoon markers
  useEffect(() => {
    if (!typhLayerRef.current) return;
    typhLayerRef.current.clearLayers();
    typhoons.forEach(typh => {
      L.circleMarker([typh.lat, typh.lng], {
        radius: 12,
        fillColor: '#06b6d4',
        color: '#fff',
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.7,
      })
        .bindPopup(
          `<b>${typh.name}</b><br/>Category: <b>${typh.category}</b><br/>Wind: ${typh.windSpeed} km/h<br/>Pressure: ${typh.pressure} hPa`
        )
        .addTo(typhLayerRef.current!);
    });
  }, [typhoons]);

  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden shadow-sm">
      <div ref={containerRef} style={{ height: 460, width: '100%', zIndex: 10 }} />
      <div className="px-4 py-3 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 text-xs text-gray-600 dark:text-gray-400">
        {[
          { color: '#ef4444', label: 'M6+ (Critical)' },
          { color: '#f59e0b', label: 'M5-5.9 (Major)' },
          { color: '#eab308', label: 'M3-4.9 (Moderate)' },
          { color: '#10b981', label: 'M0-2.9 (Minor)' },
          { color: '#8b5cf6', label: 'Volcano Alert' },
          { color: '#06b6d4', label: 'Typhoon' },
        ].map(({ color, label }) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
