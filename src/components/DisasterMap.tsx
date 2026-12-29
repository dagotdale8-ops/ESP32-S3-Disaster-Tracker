import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Map as MapIcon } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { categories, keyOf } from '../presentation.ts';
import { region, type Report } from '../types.ts';

const extent: L.LatLngBoundsExpression = [
  [region.south, region.west],
  [region.north, region.east],
];
const fitOptions: L.FitBoundsOptions = { padding: [20, 20] };
type Pin = { marker: L.Marker; button: HTMLButtonElement };
type Coastline = [isPhilippines: boolean, ring: L.LatLngTuple[]];

function focusReport(view: L.Map, selected: Report, events: Report[]) {
  const target = L.latLng(selected.lat, selected.lon);
  const center = view.project(target);
  // Measure marker spacing in pixels. Coordinates stay at the reported location.
  const spacing = events.reduce((nearest, item) => {
    if (item === selected) return nearest;
    const distance = center.distanceTo(view.project([item.lat, item.lon]));
    return distance > 0 ? Math.min(nearest, distance) : nearest;
  }, Infinity);
  const gap = 38;
  if (spacing < gap) {
    const zoom = Math.min(view.getMaxZoom(), view.getZoom() + Math.ceil(Math.log2(gap / spacing)));
    view.setView(target, zoom, { animate: false });
  } else {
    view.panInside(target, { padding: [45, 45], animate: false });
  }
}

function drawReferenceLayer(view: L.LayerGroup, dark: boolean) {
  const gridStyle = {
    interactive: false,
    color: dark ? '#a7c4d6' : '#3f7187',
    opacity: 0.17,
    weight: 0.75,
  };
  for (let lon = 100; lon <= 145; lon += 5) {
    L.polyline(
      [
        [-5, lon],
        [32, lon],
      ],
      gridStyle,
    ).addTo(view);
  }
  for (let lat = 0; lat <= 30; lat += 5) {
    L.polyline(
      [
        [lat, 98],
        [lat, 148],
      ],
      gridStyle,
    ).addTo(view);
  }
  L.rectangle(extent, {
    interactive: false,
    color: dark ? '#97cadd' : '#256080',
    weight: 1,
    opacity: 0.63,
    dashArray: '4 5',
    fill: false,
  }).addTo(view);
}
const labels: [number, number, string, string][] = [
  [17.4, 121.4, 'LUZON', 'island'],
  [10.2, 121.4, 'VISAYAS', 'island'],
  [6.9, 124.6, 'MINDANAO', 'island'],
  [13.5, 129.3, 'Philippine Sea', 'water'],
  [8, 119.5, 'Sulu Sea', 'water'],
  [16, 115, 'South China Sea', 'water wide'],
  [14.6, 120.98, 'Manila', 'city'],
  [10.32, 123.9, 'Cebu', 'city'],
  [5, 114.8, 'BORNEO', 'island wide'],
];

export default function DisasterMap({
  events,
  selected,
  choose,
  dark,
}: {
  events: Report[];
  selected?: string;
  choose: (id: string) => void;
  dark: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const pins = useRef(new Map<string, Pin>());
  const [failed, setFailed] = useState(false);
  const [coast, setCoast] = useState<Coastline[]>([]);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const markers = pins.current;
    const view = L.map(node, {
      scrollWheelZoom: false,
      zoomSnap: 0.25,
      minZoom: 4,
      maxZoom: 9,
      maxBounds: [
        [-5, 98],
        [32, 148],
      ],
      attributionControl: false,
      preferCanvas: true,
    });
    map.current = view;
    view.fitBounds(extent, fitOptions);
    L.control.scale({ imperial: false, maxWidth: 95 }).addTo(view);
    L.control
      .attribution({ prefix: false })
      .addAttribution('Natural Earth · Reference map')
      .addTo(view);
    const controller = new AbortController();
    fetch('./coast.json', { signal: controller.signal })
      .then((response) => response.json())
      .then((shapes: Coastline[]) => {
        if (!controller.signal.aborted) setCoast(shapes);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    for (const [lat, lon, label, style] of labels) {
      L.marker([lat, lon], {
        keyboard: false,
        interactive: false,
        zIndexOffset: -1000,
        icon: L.divIcon({ className: 'map-label ' + style, html: label, iconSize: [100, 16] }),
      }).addTo(view);
    }
    const observer = new ResizeObserver(() => view.invalidateSize());
    observer.observe(node);
    return () => {
      controller.abort();
      observer.disconnect();
      markers.clear();
      view.remove();
      map.current = undefined;
    };
  }, []);
  useEffect(() => {
    const view = map.current;
    if (!view || !coast.length) return;
    const layer = L.layerGroup().addTo(view);
    const palette = dark
      ? { coast: '#7daca7', land: '#315957', neighbor: '#243e4c', border: '#456477' }
      : { coast: '#88ae9b', land: '#f8f8e9', neighbor: '#e2ebe2', border: '#a8c2bd' };
    for (const [ph, ring] of coast) {
      L.polygon(ring, {
        interactive: false,
        weight: 0.85,
        color: ph ? palette.coast : palette.border,
        fillColor: ph ? palette.land : palette.neighbor,
        fillOpacity: 1,
      }).addTo(layer);
    }
    drawReferenceLayer(layer, dark);
    return () => {
      layer.remove();
    };
  }, [coast, dark]);
  useEffect(() => {
    const view = map.current;
    if (!view) return;
    // Reuse buttons so that background polls preserve focus and the user's map position.
    const visible = new Set(events.map(keyOf));
    for (const [id, pin] of pins.current) {
      if (!visible.has(id)) {
        pin.marker.remove();
        pins.current.delete(id);
      }
    }
    for (const item of events) {
      const id = keyOf(item);
      const active = id === selected;
      let pin = pins.current.get(id);
      if (!pin) {
        const button = document.createElement('button');
        button.type = 'button';
        const icon = L.divIcon({ className: 'marker', html: button, iconSize: [28, 28] });
        const marker = L.marker([item.lat, item.lon], { keyboard: false, icon }).addTo(view);
        pin = { marker, button };
        pins.current.set(id, pin);
      }
      const { button, marker } = pin;
      if (active && !button.classList.contains('picked')) focusReport(view, item, events);
      marker.setLatLng([item.lat, item.lon]).setZIndexOffset(active ? 1000 : 0);
      button.className = 'pin ' + item.kind + (active ? ' picked' : '');
      button.title = categories[item.kind].singular + ' · ' + item.title;
      button.setAttribute('aria-label', 'Show ' + button.title);
      button.setAttribute('aria-pressed', String(active));
      button.onclick = () => choose(id);
    }
  }, [events, selected, choose]);
  const active = events.find((event) => keyOf(event) === selected);
  return (
    <section className="panel mapPanel" aria-label="Event map">
      <div className="panelHead">
        <h2>
          <MapIcon />
          Event map
        </h2>
        <button className="reset" onClick={() => map.current?.fitBounds(extent, fitOptions)}>
          <LocateFixed /> Reset view
        </button>
      </div>
      <div ref={container} className="map" aria-label="Regional map of the Philippines" />
      <div className="mapNote" aria-live="polite">
        {failed ? (
          'Coastline unavailable. See the report list for locations.'
        ) : active ? (
          <>
            <strong>{active.title}</strong>
            <span>
              {active.lat.toFixed(2)}° N · {active.lon.toFixed(2)}° E
            </span>
          </>
        ) : (
          <>
            <span className="boundary">Report coverage</span>
            <span>4–22° N · 116–130° E</span>
          </>
        )}
      </div>
    </section>
  );
}
