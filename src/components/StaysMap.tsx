import { useEffect, useMemo, useRef, useState } from 'react';
import { Map as MLMap, Marker, type GeoJSONSource, type LngLatBoundsLike } from 'maplibre-gl';
import type { Variant } from '../types';
import { planDays } from '../lib/plan';
import { nightPlace, nights, stays } from '../lib/stays';
import { useDayRoutes } from '../lib/useRoutes';
import { useStore } from '../store';
import { STYLE, firstSymbolLayer, recolor, stayPin, stayPoint, toneOf } from './mapKit';

type LngLat = [number, number];

/** Room for the labels: they sit above their spot and run to the right. */
const PAD = { top: 40, bottom: 18, left: 26, right: 110 };

/** "Base 1 · Fort William" → "Fort William": the small map has room for the place only. */
const short = (s: string) => s.split('·').pop()!.trim();

/**
 * A small map of where we sleep: a house for each stay of the plan, a "!" where a night has nothing yet,
 * the ferry as a dashed line and the route faintly behind. Click a marker to jump to its card.
 */
export function StaysMap({ variant, onPick }: { variant: Variant; onPick: (target: string) => void }) {
  const { trip, t, tx } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const days = useMemo(() => planDays(trip, variant), [trip, variant]);
  const routes = useDayRoutes(days);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const fitRef = useRef<LngLatBoundsLike | null>(null);

  useEffect(() => {
    if (!box.current) return;
    let map: MLMap;
    try {
      // A picture of the trip, not a map to explore: no dragging or zooming, the markers are the buttons.
      map = new MLMap({ container: box.current, style: STYLE, center: [-3.5, 55.5], zoom: 4.5, interactive: false, attributionControl: { compact: true } });
    } catch {
      setFailed(true);
      return;
    }
    mapRef.current = map;
    map.on('load', () => {
      recolor(map);
      // Credits behind the (i) button: the map is small.
      box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      const before = firstSymbolLayer(map);
      map.addSource('st-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('st-ferry', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'st-route', type: 'line', source: 'st-route', paint: { 'line-color': '#14213D', 'line-width': 2, 'line-opacity': 0.28 }, layout: { 'line-join': 'round' } }, before);
      map.addLayer({ id: 'st-ferry', type: 'line', source: 'st-ferry', paint: { 'line-color': '#14213D', 'line-width': 2, 'line-dasharray': [1.5, 1.8], 'line-opacity': 0.7 } }, before);
      setReady(true);
    });
    // Folded away and opened again, or a new window size: show everything again.
    const ro = new ResizeObserver(() => {
      map.resize();
      if (fitRef.current && box.current?.offsetWidth) map.fitBounds(fitRef.current, { padding: PAD, duration: 0, maxZoom: 9 });
    });
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    markers.current.forEach((m) => m.remove());
    markers.current = [];
    const pts: LngLat[] = [];
    const add = (el: HTMLElement, at: { lat: number; lon: number }, target: string) => {
      el.addEventListener('click', () => pickRef.current(target));
      markers.current.push(new Marker({ element: el, anchor: 'bottom-left', offset: [-19, -2] }).setLngLat([at.lon, at.lat]).addTo(map));
      pts.push([at.lon, at.lat]);
    };
    const ids = new Set(days.map((d) => d.id));
    for (const b of stays(trip)) {
      if (!b.dayIds?.some((id) => ids.has(id))) continue;
      const at = stayPoint(b, days);
      if (at) add(stayPin(short(tx(b.title)), toneOf(b), tx(b.title)), at, 'stay-' + b.id);
    }
    // Nights with nothing yet, one marker per place.
    const seen = new Set<string>();
    for (const n of nights(trip, variant)) {
      if (n.kind !== 'open') continue;
      const at = nightPlace(n.day);
      if (!at) continue;
      const k = at.lat.toFixed(2) + ',' + at.lon.toFixed(2);
      if (seen.has(k)) continue;
      seen.add(k);
      add(stayPin(short(tx(at.name)), 'empty', `${tx(at.name)}: ${t('night.open')}`, 'warn'), at, 'stays-open');
    }
    const road = days.flatMap((d) => (routes[d.id]?.parts ?? []).filter((p) => p.kind === 'road').map((p) => p.coords));
    (map.getSource('st-route') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: road.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } })) });
    (map.getSource('st-ferry') as GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: trip.crossings.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [c.from, c.to] } })),
    });
    // Frame the stays (and the ferry when the plan has no stays yet).
    const frame = pts.length > 1 ? pts : [...pts, ...trip.crossings.flatMap((c) => [c.from, c.to])];
    if (frame.length) {
      const xs = frame.map((p) => p[0]);
      const ys = frame.map((p) => p[1]);
      fitRef.current = [
        [Math.min(...xs), Math.min(...ys)],
        [Math.max(...xs), Math.max(...ys)],
      ];
      map.resize();
      map.fitBounds(fitRef.current, { padding: PAD, duration: 0, maxZoom: 9 });
    }
  }, [ready, trip, variant, days, routes, t, tx]);

  return (
    <div className="stays-map">
      <div ref={box} className="stays-map-box" role="img" aria-label={t('stay.mapTitle')} />
      {failed && <p className="small muted pad-s">{t('map.failed')}</p>}
    </div>
  );
}
