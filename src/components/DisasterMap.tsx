import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Map as MapIcon } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { categories, keyOf } from '../presentation.ts';
import { region, type Report } from '../types.ts';

const extent: L.LatLngBoundsExpression = [[region.south, region.west], [region.north, region.east]];
const labels: [number, number, string, string][] = [
  [17.4, 121.4, 'LUZON', 'island'], [10.2, 121.4, 'VISAYAS', 'island'],
  [6.9, 124.6, 'MINDANAO', 'island'], [13.5, 129.3, 'Philippine Sea', 'water'],
  [8, 119.5, 'Sulu Sea', 'water'], [16, 115, 'South China Sea', 'water wide'],
  [14.6, 120.98, 'Manila', 'city'], [10.32, 123.9, 'Cebu', 'city'],
  [5, 114.8, 'BORNEO', 'island wide'],
];

export default function DisasterMap({ events, selected, choose }: {
  events: Report[], selected?: string, choose: (id: string) => void
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = container.current!;
    const view = L.map(node, { scrollWheelZoom: false, zoomSnap: 0.25, minZoom: 4, maxZoom: 9,
      maxBounds: [[-5, 98], [32, 148]], attributionControl: false, preferCanvas: true });
    map.current = view;
    view.fitBounds(extent, { padding: [12, 12] });
    L.control.attribution({ prefix: false }).addAttribution('Natural Earth · Reference map').addTo(view);
    const controller = new AbortController();
    fetch('./coast.json', { signal: controller.signal }).then(response => response.json())
      .then((shapes: [boolean, L.LatLngTuple[]][]) => {
        if (controller.signal.aborted) return;
        for (const [ph, line] of shapes) {
          L.polygon(line, { interactive: false, weight: 0.85, color: ph ? '#88ae9b' : '#a8c2bd',
            fillColor: ph ? '#f8f8e9' : '#e2ebe2', fillOpacity: 1 }).addTo(view);
        }
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    for (const [lat, lon, label, style] of labels) {
      L.marker([lat, lon], { keyboard: false, interactive: false, zIndexOffset: -1000,
        icon: L.divIcon({ className: 'map-label ' + style, html: label, iconSize: [100, 16] }) }).addTo(view);
    }
    const observer = new ResizeObserver(() => view.invalidateSize());
    observer.observe(node);
    return () => { controller.abort(); observer.disconnect(); view.remove(); map.current = undefined; };
  }, []);
  useEffect(() => {
    const view = map.current!;
    const group = L.layerGroup().addTo(view);
    events.forEach(item => {
      const id = keyOf(item);
      const active = id === selected;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pin ' + item.kind + (active ? ' picked' : '');
      el.title = categories[item.kind].singular + ' · ' + item.title;
      el.setAttribute('aria-label', 'Show ' + el.title);
      el.onclick = () => choose(id);
      L.marker([item.lat, item.lon], { keyboard: false, zIndexOffset: active ? 1000 : 0,
        icon: L.divIcon({ className: 'marker', html: el, iconSize: [28, 28] }) }).addTo(group);
      if (active) view.panInside([item.lat, item.lon], { padding: [45, 45] });
    });
    return () => { group.remove(); };
  }, [events, selected, choose]);
  return <section className="panel mapPanel" aria-label="Event map">
    <div className="panelHead"><h2><MapIcon/>Event map</h2>
      <button className="reset" onClick={() => map.current?.fitBounds(extent, { padding: [12,12] })}>
        <LocateFixed/> Reset view
      </button>
    </div>
    <div ref={container} className="map" aria-label="Regional map of the Philippines" />
    {failed && <p role="alert">Coastline unavailable. Use the report list for locations.</p>}
  </section>;
}
