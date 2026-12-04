import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import type { AreaCell } from '@/lib/remedy/geo';
import { cn } from '@/lib/utils';

interface AreaMapProps {
  cells: AreaCell[];
  /** Label for a cell, already translated (area name + counts). */
  label: (cell: AreaCell) => string;
  onSelect: (cell: AreaCell) => void;
  className?: string;
  /** Cells to draw with a pulse (new activity). */
  pulse?: ReadonlySet<string>;
  /**
   * Show this box instead of fitting the cells, and keep the view when cells change
   * (a live map shouldn't jump on each new listing). Changing it moves the map.
   */
  focus?: [[number, number], [number, number]];
}

/** Lebanon, shown when nothing is on the map yet. */
const DEFAULT_BOUNDS: L.LatLngBoundsExpression = [[33.0, 35.0], [34.7, 36.7]];

/** Metres between two points (haversine), for sizing an area disc to cover its cell. */
function metres(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Where medicine is, by rough area only. Each listing's location is a ~30–40 km
 * geohash cell (see geo.ts). The map draws a soft, blurred disc that covers the
 * whole cell, with a count bubble at the cell's centre: never a pin, and zoom
 * stops at city level so an area can't be read as a point.
 */
export default function AreaMap({ cells, label, onSelect, className, pulse, focus }: AreaMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, {
      minZoom: 3,
      maxZoom: 10,
      // Whole zoom levels only: fractional zoom scales tiles and leaves hairline seams between them.
      zoomSnap: 1,
      attributionControl: true,
      zoomAnimation: !reduceMotion,
      fadeAnimation: !reduceMotion,
      markerZoomAnimation: !reduceMotion,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 10,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      // OpenStreetMap's tile usage policy requires a Referer from browser apps; tiles
      // fetched without one come back as a "blocked" image. Send the origin only
      // (https://rxemedy.net), never the page path.
      referrerPolicy: 'strict-origin',
    }).addTo(m);
    // Plain text credit; Leaflet's default prefix adds a flag, out of place in a neutral aid app.
    m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    m.fitBounds(DEFAULT_BOUNDS);
    map.current = m;
    layer.current = L.layerGroup().addTo(m);
    return () => { m.remove(); map.current = null; };
  }, [reduceMotion]);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const cell of cells) {
      const { south, west, north, east } = cell.bounds;
      const centre: [number, number] = [(south + north) / 2, (west + east) / 2];
      const text = label(cell);
      // The disc reaches every corner of the cell: an area, never smaller than the cell.
      const disc = L.circle(centre, {
        radius: metres(centre, [north, east]),
        stroke: false,
        fillOpacity: 1,
        className: cn(
          'remedy-area',
          cell.offers > 0 ? 'remedy-area--offers' : 'remedy-area--needs',
          pulse?.has(cell.geohash) && 'remedy-area--pulse',
        ),
        interactive: true,
      });
      disc.on('click', () => onSelect(cell));
      disc.addTo(g);

      // The count bubble: the keyboard and screen-reader target for the area.
      const parts = [
        cell.offers > 0 ? `<span class="remedy-count remedy-count--offers" aria-hidden="true">${cell.offers}</span>` : '',
        cell.needs > 0 ? `<span class="remedy-count remedy-count--needs" aria-hidden="true">${cell.needs}</span>` : '',
      ].join('');
      const bubble = L.marker(centre, {
        icon: L.divIcon({
          className: 'remedy-bubble-anchor',
          html: `<button type="button" class="remedy-bubble" aria-label="${escapeHtml(text)}" title="${escapeHtml(text)}">${parts}</button>`,
          iconSize: [0, 0],
        }),
        keyboard: false,
      });
      bubble.on('add', () => {
        const btn = bubble.getElement()?.querySelector('button');
        btn?.addEventListener('click', (e) => { e.stopPropagation(); onSelect(cell); });
      });
      bubble.addTo(g);
    }
    if (!focus && cells.length > 0) {
      const b = L.latLngBounds(cells.flatMap((c) => [[c.bounds.south, c.bounds.west], [c.bounds.north, c.bounds.east]] as [number, number][]));
      m.fitBounds(b, { padding: [32, 32], maxZoom: 9, animate: !reduceMotion });
    }
  }, [cells, label, onSelect, reduceMotion, pulse, focus]);

  // A focus box: move there when it changes, not when cells do.
  const focusKey = focus ? focus.flat().join(',') : '';
  useEffect(() => {
    const m = map.current;
    if (!m || !focusKey) return;
    const [s, w, n, e] = focusKey.split(',').map(Number);
    m.fitBounds([[s, w], [n, e]], { padding: [16, 16], animate: !reduceMotion });
  }, [focusKey, reduceMotion]);

  return <div ref={el} dir="ltr" className={className} />;
}
