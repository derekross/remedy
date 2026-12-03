import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import type { AreaCell } from '@/lib/remedy/geo';

interface AreaMapProps {
  cells: AreaCell[];
  /** Label for a cell, already translated (area name + counts). */
  label: (cell: AreaCell) => string;
  onSelect: (cell: AreaCell) => void;
  className?: string;
}

/** Lebanon, shown when nothing is on the map yet. */
const DEFAULT_BOUNDS: L.LatLngBoundsExpression = [[33.0, 35.0], [34.7, 36.7]];

/**
 * Where medicine is, by rough area only. Each listing's location is a ~30–40 km
 * geohash cell (see geo.ts); the map draws that whole cell as a square and never
 * a pin, and zoom stops at city level so the square can't be read as a point.
 */
export default function AreaMap({ cells, label, onSelect, className }: AreaMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { minZoom: 3, maxZoom: 10, zoomSnap: 0.5, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 10,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      referrerPolicy: 'no-referrer',
    }).addTo(m);
    // Plain text credit; Leaflet's default prefix adds a flag, out of place in a neutral aid app.
    m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    m.fitBounds(DEFAULT_BOUNDS);
    map.current = m;
    layer.current = L.layerGroup().addTo(m);
    return () => { m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const tint = getComputedStyle(document.documentElement).getPropertyValue('--tint').trim() || '#007a52';
    const max = Math.max(1, ...cells.map((c) => c.offers + c.needs));
    for (const cell of cells) {
      const { south, west, north, east } = cell.bounds;
      const weight = (cell.offers + cell.needs) / max;
      const rect = L.rectangle([[south, west], [north, east]], {
        color: tint, weight: 2, fillColor: tint, fillOpacity: 0.15 + 0.35 * weight,
      });
      const text = label(cell);
      rect.bindTooltip(text, { direction: 'top', sticky: true });
      rect.on('click', () => onSelect(cell));
      // Keyboard and screen-reader access to each square.
      rect.on('add', () => {
        const path = rect.getElement();
        if (!path) return;
        path.setAttribute('role', 'button');
        path.setAttribute('tabindex', '0');
        path.setAttribute('aria-label', text);
        path.addEventListener('keydown', (e) => {
          if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); onSelect(cell); }
        });
      });
      rect.addTo(g);
    }
    if (cells.length > 0) {
      const b = L.latLngBounds(cells.flatMap((c) => [[c.bounds.south, c.bounds.west], [c.bounds.north, c.bounds.east]] as [number, number][]));
      m.fitBounds(b, { padding: [24, 24], maxZoom: 9 });
    }
  }, [cells, label, onSelect]);

  return <div ref={el} dir="ltr" className={className} />;
}
