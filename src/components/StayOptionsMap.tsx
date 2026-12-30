import { useEffect, useRef, useState } from 'react';
import { Map as MLMap, Marker, NavigationControl, type GeoJSONSource, type LngLatBoundsLike } from 'maplibre-gl';
import type { Booking, Stop } from '../types';
import { useStore } from '../store';
import { STYLE, firstSymbolLayer, recolor, stayPin, toneOf } from './mapKit';

export interface Candidate {
  id: string;
  letter: string;
  name: string;
  lat: number;
  lon: number;
}

const PAD = { top: 44, bottom: 22, left: 30, right: 60 };
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/**
 * Where the places the crew is choosing between are, next to the stops of the days that start there: a lettered
 * marker for each option (the letters match the list), a dot with its name for each stop (gold for main quests).
 * Click a letter to jump to that option.
 */
export function StayOptionsMap({ stay, color, candidates, sights, mainIds, onPick }: { stay: Booking; color: string; candidates: Candidate[]; sights: Stop[]; mainIds: Set<string>; onPick: (optId: string) => void }) {
  const { t, tx, lang } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const fitRef = useRef<LngLatBoundsLike | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!box.current) return;
    let map: MLMap;
    try {
      // A map you can move, but only with two fingers (phone) or Ctrl + scroll (computer), so the page still scrolls.
      map = new MLMap({
        container: box.current,
        style: STYLE,
        center: [-5, 56.9],
        zoom: 7,
        cooperativeGestures: true,
        dragRotate: false,
        touchPitch: false,
        attributionControl: { compact: true },
        locale: {
          'CooperativeGesturesHandler.WindowsHelpText': t('map.coopWin'),
          'CooperativeGesturesHandler.MacHelpText': t('map.coopMac'),
          'CooperativeGesturesHandler.MobileHelpText': t('map.coopMobile'),
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      recolor(map);
      box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      const before = firstSymbolLayer(map);
      map.addSource('so-sights', { type: 'geojson', data: EMPTY });
      map.addLayer(
        { id: 'so-dots', type: 'circle', source: 'so-sights', paint: { 'circle-radius': ['case', ['get', 'main'], 6, 4.5], 'circle-color': ['case', ['get', 'main'], '#e3a21a', '#14213d'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } },
        before,
      );
      map.addLayer({
        id: 'so-names',
        type: 'symbol',
        source: 'so-sights',
        layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.7], 'text-max-width': 9 },
        paint: { 'text-color': '#14213d', 'text-halo-color': '#fff', 'text-halo-width': 1.6 },
      });
      setReady(true);
    });
    const ro = new ResizeObserver(() => {
      map.resize();
      if (fitRef.current && box.current?.offsetWidth) map.fitBounds(fitRef.current, { padding: PAD, duration: 0, maxZoom: 11 });
    });
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // The gesture hints are in the map's language: a new map when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource('so-sights') as GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: sights.map((s) => ({ type: 'Feature', properties: { name: tx(s.name), main: !!s.questId && mainIds.has(s.questId) }, geometry: { type: 'Point', coordinates: [s.lon, s.lat] } })),
    });
    markers.current.forEach((m) => m.remove());
    markers.current = [];
    const pts: [number, number][] = sights.map((s) => [s.lon, s.lat]);
    const put = (el: HTMLElement, lat: number, lon: number) => {
      markers.current.push(new Marker({ element: el, anchor: 'bottom-left', offset: [-19, -2] }).setLngLat([lon, lat]).addTo(map));
      pts.push([lon, lat]);
    };
    // The stay's own address, when it has one: the house the options are compared with.
    if (stay.lat !== undefined && stay.lon !== undefined && !candidates.some((c) => c.lat === stay.lat && c.lon === stay.lon)) {
      const el = stayPin(tx(stay.title), toneOf(stay), tx(stay.title));
      el.tabIndex = -1;
      put(el, stay.lat, stay.lon);
    }
    for (const c of candidates) {
      // Just the letter: the list under the map says which place it is, and close places do not hide each other.
      const el = stayPin('', 'option', `${c.letter}: ${c.name}`, c.letter);
      el.title = `${c.letter} · ${c.name}`;
      el.style.setProperty('--c', color);
      el.addEventListener('click', () => pickRef.current(c.id));
      put(el, c.lat, c.lon);
    }
    if (pts.length) {
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      fitRef.current = [
        [Math.min(...xs), Math.min(...ys)],
        [Math.max(...xs), Math.max(...ys)],
      ];
      map.resize();
      map.fitBounds(fitRef.current, { padding: PAD, duration: 0, maxZoom: 11 });
    }
  }, [ready, stay, color, candidates, sights, mainIds, tx]);

  return (
    <div className="so-map">
      <div ref={box} className="so-map-box" />
      <div className="so-legend small muted" aria-hidden="true">
        <span>
          <i className="so-dot so-dot-main" /> {t('stay.mainStop')}
        </span>
        <span>
          <i className="so-dot" /> {t('stay.otherStop')}
        </span>
      </div>
      {failed && <p className="small muted pad-s">{t('map.failed')}</p>}
    </div>
  );
}
