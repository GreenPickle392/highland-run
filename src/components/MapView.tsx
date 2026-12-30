import { useEffect, useRef, useState } from 'react';
import { Map as MLMap, Marker, NavigationControl, Popup, ScaleControl, type GeoJSONSource, type LngLat as MLLngLat, type LngLatBoundsLike } from 'maplibre-gl';
import { HOUSE, STYLE, escapeHtml, firstSymbolLayer, recolor, stayPin, stayPoint, toneOf } from './mapKit';
import { stayRuns, stays } from '../lib/stays';
import { PACE, haversineKm, routeStops, segmentKey } from '../lib/routing';
import type { Challenge, Chapter, Crossing, Day, Quest, RouteResult, Variant } from '../types';
import { dayRouteSoon, type DayRoute } from '../lib/useRoutes';
import { addCostKm, bestInsertIndex, dayDates, dayNumber, distanceToLineKm, isOverLimit, kmLimit, mapCategory } from '../lib/plan';
import { fmtDate, fmtDuration, fmtKm } from '../i18n';
import type { MapFilter } from '../lib/mapFilter';
import { getWiki, photoRef, requestWiki } from '../lib/wiki';
import { useStore } from '../store';

export interface Padding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface PointPlace {
  name: string;
  lat: number;
  lon: number;
}

interface Props {
  days: Day[];
  routes: Record<string, DayRoute>;
  chapters: Chapter[];
  crossings: Crossing[];
  quests: Quest[];
  riderCount: number;
  selectedDayId: string | null;
  selectedDayNum: number;
  onSelectDay: (id: string) => void;
  /** bump to show the whole trip */
  overviewTick: number;
  /** bump to show the selected day again (its base moved) */
  refitTick: number;
  padding: Padding;
  playing: boolean;
  onPlayDay: (id: string) => void;
  onPlayEnd: () => void;
  /** dayId: the day to plan it on (else the selected day) */
  onQuestAction: (questId: string, action: QuestAction, dayId?: string) => void;
  onAddPoint: (p: PointPlace, where: 'day' | 'idea', dayId?: string) => void;
  /** Takes a stop of the selected day off the day (sights go back to the ideas) */
  onRemoveStop: (stopId: string) => void;
  /** What to show: kinds of places, challenges, the other days' routes */
  filter: MapFilter;
  challenges: Challenge[];
  onOpenChallenges: () => void;
  variant: Variant;
  /** 'day': ideas near the selected day only; 'trip' (after "Whole trip"): all of them */
  scope: 'day' | 'trip';
  onOpenStays: () => void;
}

/** Ideas this far from the selected day's route show while planning that day. */
const NEAR_KM = 40;

export type QuestAction = 'plan' | 'skip' | 'restore' | 'main' | 'side';

type LngLat = [number, number];
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Rides from a base to a place, once per pair. */
const rideCache = new Map<string, RouteResult>();

/** Which names win when flags would overlap: the day's stops first, then main quests, side quests, ideas. */
const NAME_RANK: Record<string, number> = { stop: 0, main: 1, side: 2, idea: 3, skipped: 4 };

/** A rounded flag for the names, stretchable around the text (drawn at twice the size for sharp screens). */
function flagImage(stroke: string): { width: number; height: number; data: Uint8ClampedArray } {
  const W = 40;
  const H = 32;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.strokeStyle = stroke;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(1.5, 1.5, W - 3, H - 3, 10);
  g.fill();
  g.stroke();
  return { width: W, height: H, data: g.getImageData(0, 0, W, H).data };
}

function boundsOf(coords: LngLat[]): LngLatBoundsLike | null {
  if (!coords.length) return null;
  let [minX, minY] = coords[0];
  let [maxX, maxY] = coords[0];
  for (const [x, y] of coords) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [
    [minX, minY],
    [maxX, maxY],
  ];
}

function dayCoords(day: Day, route?: DayRoute): LngLat[] {
  const fromRoute = route?.parts.flatMap((p) => p.coords) ?? [];
  return fromRoute.length ? fromRoute : day.stops.map((s) => [s.lon, s.lat] as LngLat);
}

/** A popup button; sub is a second, smaller line (what it does to the day), over marks it red. */
type PopButton = { label: string | (() => string); sub?: string; over?: boolean; primary?: boolean; onClick: () => void };

/**
 * Popup content with real buttons (MapLibre popups take DOM nodes). Labels can be functions: they are filled in
 * each time the popup opens.
 */
function popupNode(html: string, buttons: PopButton[]): HTMLElement & { refresh: () => void } {
  const el = document.createElement('div') as HTMLDivElement & { refresh: () => void };
  el.className = 'pop';
  el.innerHTML = html;
  const fills: (() => void)[] = [];
  if (buttons.length) {
    const row = document.createElement('div');
    row.className = 'pop-actions';
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-small' + (b.primary ? ' btn-primary' : '') + (b.sub ? ' pb-two' : '');
      const fill = () => {
        const label = typeof b.label === 'function' ? b.label() : b.label;
        if (!b.sub) return void (btn.textContent = label);
        btn.innerHTML = `<span class="pb-label">${escapeHtml(label)}</span><span class="pb-sub${b.over ? ' pb-over' : ''}">${escapeHtml(b.sub)}</span>`;
      };
      fill();
      fills.push(fill);
      btn.addEventListener('click', b.onClick);
      row.appendChild(btn);
    }
    el.appendChild(row);
  }
  el.refresh = () => fills.forEach((f) => f());
  el.refresh();
  return el;
}

const TROPHY =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4Zm0 1.5H4.5V7A3.5 3.5 0 0 0 8 10.5m8-5h3.5V7a3.5 3.5 0 0 1-3.5 3.5M12 13v4m-4 3h8m-5.5-3h3"/></svg>';

const STAR =
  '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3Z" fill="currentColor" stroke="#14213D" stroke-width="2" stroke-linejoin="round"/></svg>';

export function MapView(p: Props) {
  const { trip, t, tx, lang } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const markers = useRef<Marker[]>([]);
  const questMarkers = useRef<Marker[]>([]);
  const challengeMarkers = useRef<Marker[]>([]);
  const stayMarkers = useRef<Marker[]>([]);
  const clickPopup = useRef<Popup | null>(null);
  const playingRef = useRef(false);
  const latest = useRef({ p, t, tx, lang, trip });
  latest.current = { p, t, tx, lang, trip };
  /** The name flags of what the map shows: the selected day's stops and the quest stars. */
  const names = useRef<{ stops: GeoJSON.Feature[]; quests: GeoJSON.Feature[] }>({ stops: [], quests: [] });
  const pushNames = () => {
    const src = mapRef.current?.getSource('hr-names') as GeoJSONSource | undefined;
    src?.setData({ type: 'FeatureCollection', features: [...names.current.stops, ...names.current.quests] });
  };
  /** The base that rides are measured from: the last house clicked, else where the selected day starts. */
  const fromStay = useRef<string | null>(null);
  const rideOwner = useRef<Popup | null>(null);

  /**
   * A popup whose content grew (photo, ride time): place it again for its new size and, when it still sticks out
   * of the map (or under the toolbar or the day panel on a phone), slide the map just enough to show it whole.
   */
  const replace = (popup: Popup) => {
    const map = mapRef.current;
    if (!map || !popup.isOpen()) return;
    popup.setLngLat(popup.getLngLat());
    const box = map.getContainer().getBoundingClientRect();
    const r = popup.getElement().getBoundingClientRect();
    const pad = latest.current.p.padding;
    const top = box.top + Math.min(pad.top, 70);
    const bottom = box.bottom - Math.min(pad.bottom, box.height / 2);
    let dy = r.bottom > bottom ? r.bottom - bottom + 8 : 0;
    if (r.top - dy < top) dy = r.top - top - 8; // taller than the room: its top (photo, name) wins
    let dx = r.right > box.right - 8 ? r.right - box.right + 8 : 0;
    if (r.left - dx < box.left + 8) dx = r.left - box.left - 8;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) map.panBy([dx, dy], { duration: 250 });
  };

  /** The popups that are open: a click on the map or Escape closes them. */
  const openPops = useRef(new Set<Popup>());
  const track = (pp: Popup) => {
    pp.on('open', () => openPops.current.add(pp));
    pp.on('close', () => openPops.current.delete(pp));
    return pp;
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') for (const pp of [...openPops.current]) pp.remove();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const rideStart = () => {
    const { p: cur, trip: tp, tx: txx } = latest.current;
    const ids = cur.days.map((d) => d.id);
    const all = stays(tp);
    const prev = ids[ids.indexOf(cur.selectedDayId ?? '') - 1];
    const b = all.find((x) => x.id === fromStay.current) ?? (prev ? all.find((x) => x.dayIds?.includes(prev)) : undefined);
    const at = b && stayPoint(b, cur.days);
    // With an address, say where exactly: "Spean Bridge (Base 1 · Fort William)".
    const where = b?.address?.split(',')[0].trim();
    if (b && at) return { name: where && where !== txx(b.title) ? `${where} (${txx(b.title)})` : txx(b.title), ...at };
    const first = cur.days.find((d) => d.id === cur.selectedDayId)?.stops[0];
    return first ? { name: txx(first.name), lat: first.lat, lon: first.lon } : null;
  };
  const drawRide = (coords: LngLat[] | null) => {
    const src = mapRef.current?.getSource('hr-ride') as GeoJSONSource | undefined;
    src?.setData(coords ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } } : EMPTY);
  };
  /** In a place's popup: how long the ride from the base is, and that road drawn on the map while the popup is open. */
  const showRide = (node: HTMLElement, pt: { lat: number; lon: number }, popup: Popup) => {
    const a = rideStart();
    let el = node.querySelector<HTMLElement>('.pop-ride');
    if (!a || haversineKm(a, pt) < 0.3) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.className = 'pop-ride';
      node.insertBefore(el, node.querySelector('.pop-actions'));
    }
    const box = el;
    const { t: tr, lang: lg } = latest.current;
    const fill = (r?: RouteResult) =>
      (box.innerHTML = `${HOUSE}<span>${escapeHtml(tr('map.fromBase', { place: a.name }))} <b>${r ? escapeHtml(`${r.approx ? '≈ ' : ''}${fmtDuration(r.min * PACE, lg)} · ${fmtKm(r.km, lg)}`) : '…'}</b></span>`);
    rideOwner.current = popup;
    const key = segmentKey([a, pt]);
    const known = rideCache.get(key);
    fill(known);
    replace(popup);
    if (known) return drawRide(known.coords);
    drawRide(null);
    routeStops([a, pt])
      .then((r) => {
        rideCache.set(key, r);
        if (rideOwner.current !== popup || !popup.isOpen()) return;
        fill(r);
        replace(popup);
        drawRide(r.coords);
      })
      .catch(() => box.remove());
  };
  const hideRide = (popup: Popup) => {
    if (rideOwner.current !== popup) return;
    rideOwner.current = null;
    drawRide(null);
  };

  /**
   * Which day a place fits: the detour (rough km) it adds to each riding day of the plan, the day's length after,
   * and the day with the smallest detour.
   */
  type Fit = { id: string; num: number; date: string; cost: number; over: boolean };
  const fitsFor = (pt: { lat: number; lon: number }) => {
    const { p: cur, trip: tp } = latest.current;
    const dates = dayDates(tp);
    const list: Fit[] = [];
    cur.days.forEach((d, i) => {
      if (d.noRiding || d.stops.length < 2) return;
      const cost = addCostKm(d.stops, pt);
      const r = cur.routes[d.id];
      list.push({ id: d.id, num: i + 1, date: dates[d.id], cost, over: !!r && isOverLimit(tp, r.km + cost) });
    });
    const best = list.reduce<Fit | undefined>((a, f) => (!a || f.cost < a.cost ? f : a), undefined);
    return { best, sel: list.find((f) => f.id === cur.selectedDayId) };
  };
  /** "Tue 17 Aug · detour about 12 km" (or "on the way"), and a warning when the day gets too long. */
  const fitSub = (f: Fit, real = false) => {
    const { t: tr, lang: lg, trip: tp } = latest.current;
    const date = fmtDate(f.date, lg, 'long');
    const km = Math.round(f.cost);
    return (f.cost < 3 ? tr('map.fitOnWay', { date }) : tr(real ? 'map.fitDetourReal' : 'map.fitDetour', { date, km })) + (f.over ? tr('map.fitOver', { limit: kmLimit(tp) }) : '');
  };
  /**
   * The first guess is a straight line; Highland roads go round lochs and hills. So each offered day is routed with
   * the place in it, and the button then says the detour by road.
   */
  const refineFits = (node: HTMLElement, pt: { lat: number; lon: number }, fits: Fit[]) => {
    const btns = [...node.querySelectorAll<HTMLElement>('.pb-two')];
    const loads = fits.map((f, i) => {
      const day = latest.current.p.days.find((d) => d.id === f.id);
      const now = latest.current.p.routes[f.id];
      if (!day || !now || now.pending || now.approx || day.stops.some((s) => s.kind === 'ferry')) return Promise.resolve(f);
      const stops = [...day.stops];
      stops.splice(bestInsertIndex(day.stops, pt), 0, { id: 'probe', name: '', lat: pt.lat, lon: pt.lon, kind: 'sight' });
      return dayRouteSoon({ ...day, stops }).then((r) => {
        if (r.approx) return f;
        const real: Fit = { ...f, cost: Math.max(0, r.km - now.km), over: isOverLimit(latest.current.trip, r.km) };
        const sub = btns[i]?.querySelector('.pb-sub');
        if (sub) {
          sub.textContent = fitSub(real, true);
          sub.classList.toggle('pb-over', real.over);
        }
        return real;
      });
    });
    // With the road km known, the day that fits best goes first (the selected day when it is nearly as good).
    void Promise.all(loads).then((real) => {
      const row = btns[0]?.parentElement;
      if (!row || !node.isConnected || real.length < 2) return;
      const first = pickFirst(real);
      const order = real.map((f, i) => ({ f, b: btns[i] })).sort((x, y) => (x.f === first ? -1 : y.f === first ? 1 : x.f.cost - y.f.cost));
      const after = row.querySelector(':scope > button:not(.pb-two)');
      order.forEach(({ b }, i) => {
        row.insertBefore(b, after);
        b.classList.toggle('btn-primary', i === 0);
      });
    });
  };
  /** The day to offer first: the selected day when it is nearly as good and not too long where another day is not. */
  const pickFirst = (fits: Fit[]): Fit | undefined => {
    const best = fits.reduce<Fit | undefined>((a, f) => (!a || f.cost < a.cost ? f : a), undefined);
    const sel = fits.find((f) => f.id === latest.current.p.selectedDayId);
    return sel && best && sel.cost <= best.cost + 15 && !(sel.over && !best.over) ? sel : best;
  };
  /** A day worth offering: not much worse than the best one. */
  const worth = (f: Fit, best: Fit) => f.cost <= Math.max(60, best.cost * 2 + 20);
  /**
   * The days to offer for a place: the selected day when it is nearly as good as the best one, else the best day
   * first and the selected day second (if it is still reasonable).
   */
  const dayChoices = (pt: { lat: number; lon: number }, skip?: string): Fit[] => {
    const { best, sel } = fitsFor(pt);
    if (!best) return [];
    const out: Fit[] = [];
    // The selected day first when it is nearly as good, unless it gets too long and the best day does not.
    if (sel && pickFirst([sel, best]) === sel) out.push(sel);
    if (best.id !== sel?.id || !out.length) out.push(best);
    if (sel && !out.includes(sel) && worth(sel, best)) out.push(sel);
    return out.filter((f) => f.id !== skip).slice(0, 2);
  };

  // Create the map once.
  useEffect(() => {
    if (!box.current) return;
    let map: MLMap;
    try {
      map = new MLMap({
        container: box.current,
        style: STYLE,
        center: [-4.6, 56.9],
        zoom: 6,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      setFailed(true);
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-right');

    map.on('load', () => {
      recolor(map);
      // Small screens: keep the credits behind the (i) button so they do not cover the route.
      if (window.matchMedia('(max-width: 899px)').matches) box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      const before = firstSymbolLayer(map);
      map.addSource('hr-all', { type: 'geojson', data: EMPTY });
      map.addSource('hr-sel', { type: 'geojson', data: EMPTY });
      map.addSource('hr-ferry', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'hr-ferry', type: 'line', source: 'hr-ferry', paint: { 'line-color': '#14213D', 'line-width': 2.5, 'line-dasharray': [1.5, 1.8], 'line-opacity': 0.8 }, layout: { 'line-cap': 'round' } }, before);
      map.addLayer({ id: 'hr-all-casing', type: 'line', source: 'hr-all', paint: { 'line-color': '#FFF9EE', 'line-width': 6, 'line-opacity': 0.9 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }, before);
      map.addLayer(
        { id: 'hr-all', type: 'line', source: 'hr-all', filter: ['!', ['get', 'approx']], paint: { 'line-color': ['get', 'color'], 'line-width': 3.2, 'line-opacity': 0.75 }, layout: { 'line-cap': 'round', 'line-join': 'round' } },
        before,
      );
      map.addLayer(
        { id: 'hr-all-approx', type: 'line', source: 'hr-all', filter: ['get', 'approx'], paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-opacity': 0.55, 'line-dasharray': [2, 1.5] }, layout: { 'line-join': 'round' } },
        before,
      );
      map.addLayer({ id: 'hr-all-hit', type: 'line', source: 'hr-all', paint: { 'line-color': '#000', 'line-width': 18, 'line-opacity': 0 } }, before);
      map.addLayer({ id: 'hr-sel-casing', type: 'line', source: 'hr-sel', paint: { 'line-color': '#14213D', 'line-width': 10 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }, before);
      map.addLayer({ id: 'hr-sel', type: 'line', source: 'hr-sel', paint: { 'line-color': ['get', 'color'], 'line-width': 5.5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }, before);
      map.addLayer(
        { id: 'hr-sel-ferry', type: 'line', source: 'hr-sel', filter: ['==', ['get', 'kind'], 'ferry'], paint: { 'line-color': '#FFF9EE', 'line-width': 3, 'line-dasharray': [1, 1.6] } },
        before,
      );
      // The ride from the base to a place, while its popup is open.
      map.addSource('hr-ride', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'hr-ride-casing', type: 'line', source: 'hr-ride', paint: { 'line-color': '#14213D', 'line-width': 7 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }, before);
      map.addLayer({ id: 'hr-ride', type: 'line', source: 'hr-ride', paint: { 'line-color': '#E3A21A', 'line-width': 3.5, 'line-dasharray': [1.6, 1.2] }, layout: { 'line-join': 'round' } }, before);
      // Name flags (the "Names" button): overlapping ones wait until you zoom in.
      map.addImage('hr-flag', flagImage('#14213D'), { pixelRatio: 2, stretchX: [[12, 28]], stretchY: [[12, 20]], content: [8, 6, 32, 26] });
      map.addImage('hr-flag-main', flagImage('#E3A21A'), { pixelRatio: 2, stretchX: [[12, 28]], stretchY: [[12, 20]], content: [8, 6, 32, 26] });
      map.addSource('hr-names', { type: 'geojson', data: EMPTY });
      map.addLayer({
        id: 'hr-names',
        type: 'symbol',
        source: 'hr-names',
        layout: {
          visibility: latest.current.p.filter.names ? 'visible' : 'none',
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 12,
          'text-max-width': 12,
          'text-variable-anchor': ['left', 'right', 'bottom', 'top'],
          'text-radial-offset': 1.6,
          'text-justify': 'auto',
          'text-padding': 3,
          'icon-image': ['case', ['==', ['get', 'rank'], 1], 'hr-flag-main', 'hr-flag'],
          'icon-text-fit': 'both',
          'icon-text-fit-padding': [2, 3, 1, 3],
          'symbol-sort-key': ['get', 'rank'],
        },
        paint: { 'text-color': '#14213D' },
      });
      pushNames();
      map.on('mouseenter', 'hr-all-hit', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'hr-all-hit', () => (map.getCanvas().style.cursor = ''));
      setReady(true);
    });

    // A click closes an open popup (and does nothing else); a click on a route line opens that day.
    // Adding a place where nothing is: right-click, or press and hold on a touch screen.
    let hadPopup = false;
    const remember = () => (hadPopup = openPops.current.size > 0);
    map.on('mousedown', remember);
    map.on('touchstart', remember);
    map.on('click', (e) => {
      if (playingRef.current || hadPopup) return;
      // Pins and stars open their own popup (MapLibre handles that on this same click).
      if ((e.originalEvent.target as HTMLElement | null)?.closest?.('.maplibregl-marker, .maplibregl-popup')) return;
      const cur = latest.current.p;
      const hit = map.getLayer('hr-all-hit') ? map.queryRenderedFeatures(e.point, { layers: ['hr-all-hit'] }) : [];
      const dayId = hit[0]?.properties?.dayId;
      if (dayId && dayId !== cur.selectedDayId) cur.onSelectDay(dayId);
    });
    const openSpot = (at: MLLngLat) => {
      if (playingRef.current) return;
      const { t: tr, lang: lg } = latest.current;
      const { lat, lng } = at;
      const place: PointPlace = { name: tr('map.pinName'), lat, lon: lng };
      // The day it fits best (and the selected day, if that works too), each with the detour it means.
      const fits = dayChoices(place);
      const node = popupNode(`<div class="small muted">${escapeHtml(tr('map.addHere'))}</div><b class="pop-name">${escapeHtml(tr('search.loading'))}</b>`, [
        ...fits.map((f, i) => ({
          label: tr('map.addDay', { n: f.num }),
          sub: fitSub(f),
          over: f.over,
          primary: i === 0,
          onClick: () => (latest.current.p.onAddPoint(place, 'day', f.id), clickPopup.current?.remove()),
        })),
        { label: tr('map.saveIdea'), onClick: () => (latest.current.p.onAddPoint(place, 'idea'), clickPopup.current?.remove()) },
      ]);
      refineFits(node, place, fits);
      clickPopup.current?.remove();
      for (const pp of [...openPops.current]) pp.remove();
      clickPopup.current = track(new Popup({ offset: 6, className: 'hr-popup', maxWidth: '260px' }).setLngLat(at).setDOMContent(node)).addTo(map);
      // Name the spot with a free reverse lookup (Photon / OpenStreetMap).
      fetch(`https://photon.komoot.io/reverse?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&lang=${lg}`)
        .then((r) => r.json())
        .then((j) => {
          const pr = j?.features?.[0]?.properties;
          const name = pr?.name || pr?.street || pr?.city || pr?.county;
          if (name) place.name = name;
        })
        .catch(() => undefined)
        .finally(() => {
          const el = node.querySelector('.pop-name');
          if (el) el.textContent = place.name;
        });
    };
    let lastSpot = 0;
    map.on('contextmenu', (e) => {
      e.preventDefault();
      if (Date.now() - lastSpot < 1000) return; // the long press below already opened it
      if ((e.originalEvent.target as HTMLElement | null)?.closest?.('.maplibregl-marker, .maplibregl-popup')) return;
      openSpot(e.lngLat);
    });
    // Press and hold (touch screens without a context menu, like the iPhone).
    const canvasBox = map.getCanvasContainer();
    let hold: { timer: ReturnType<typeof setTimeout>; x: number; y: number } | null = null;
    let held = false;
    const letGo = () => {
      if (hold) clearTimeout(hold.timer);
      hold = null;
    };
    canvasBox.addEventListener(
      'touchstart',
      (ev) => {
        letGo();
        held = false;
        const tt = ev.touches[0];
        if (ev.touches.length !== 1 || (ev.target as HTMLElement).closest?.('.maplibregl-marker, .maplibregl-popup')) return;
        const r = canvasBox.getBoundingClientRect();
        const x = tt.clientX - r.left;
        const y = tt.clientY - r.top;
        hold = {
          x: tt.clientX,
          y: tt.clientY,
          timer: setTimeout(() => {
            hold = null;
            held = true;
            lastSpot = Date.now();
            openSpot(map.unproject([x, y]));
          }, 550),
        };
      },
      { passive: true },
    );
    canvasBox.addEventListener(
      'touchmove',
      (ev) => {
        const tt = ev.touches[0];
        if (hold && (!tt || Math.hypot(tt.clientX - hold.x, tt.clientY - hold.y) > 10)) letGo();
      },
      { passive: true },
    );
    // Letting go after a hold must not count as a tap (which would close the popup it just opened).
    canvasBox.addEventListener(
      'touchend',
      (ev) => {
        if (held) ev.preventDefault();
        held = false;
        letGo();
      },
      { passive: false },
    );
    canvasBox.addEventListener('touchcancel', letGo, { passive: true });
    map.on('error', (e) => console.warn('map:', e.error?.message ?? e));

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Route lines.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const chapterColor = (d: Day) => p.chapters.find((c) => c.id === d.chapterId)?.color ?? '#14213D';
    const all: GeoJSON.Feature[] = [];
    const sel: GeoJSON.Feature[] = [];
    const ferry: GeoJSON.Feature[] = p.crossings.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [c.from, c.to] } }));
    for (const d of p.days) {
      const r = p.routes[d.id];
      if (!r) continue;
      for (const part of r.parts) {
        const f: GeoJSON.Feature = { type: 'Feature', properties: { dayId: d.id, color: chapterColor(d), approx: !!part.approx, kind: part.kind }, geometry: { type: 'LineString', coordinates: part.coords } };
        if (part.kind === 'ferry') ferry.push(f);
        else all.push(f);
        if (d.id === p.selectedDayId) sel.push(f);
      }
    }
    (map.getSource('hr-all') as GeoJSONSource).setData({ type: 'FeatureCollection', features: all });
    (map.getSource('hr-ferry') as GeoJSONSource).setData({ type: 'FeatureCollection', features: ferry });
    if (!playingRef.current) (map.getSource('hr-sel') as GeoJSONSource).setData({ type: 'FeatureCollection', features: sel });
  }, [ready, p.days, p.routes, p.selectedDayId, p.chapters, p.crossings]);

  // Numbered stop pins of the selected day.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    markers.current.forEach((m) => m.remove());
    markers.current = [];
    names.current.stops = [];
    pushNames();
    const day = p.days.find((d) => d.id === p.selectedDayId);
    if (!day) return;
    const color = p.chapters.find((c) => c.id === day.chapterId)?.color ?? '#14213D';
    const seen = new Set<string>();
    day.stops.forEach((s, i) => {
      const k = s.lat.toFixed(4) + ',' + s.lon.toFixed(4);
      if (seen.has(k)) return; // round trips: one pin for the base
      seen.add(k);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pin' + (s.kind === 'base' ? ' pin-base' : '') + (s.questId ? ' pin-quest' : '');
      el.style.setProperty('--pin', color);
      el.textContent = String(i + 1);
      el.setAttribute('aria-label', `${i + 1}. ${tx(s.name)}`);
      const removable = s.kind === 'sight' || !!s.questId;
      const node = popupNode(
        `<b>${escapeHtml(tx(s.name))}</b>${s.time ? `<div class="muted">${escapeHtml(s.time)}</div>` : ''}${s.note ? `<div>${escapeHtml(tx(s.note))}</div>` : ''}`,
        removable ? [{ label: t('map.takeOut', { n: p.selectedDayNum }), onClick: () => latest.current.p.onRemoveStop(s.id) }] : [],
      );
      const popup = track(new Popup({ offset: 18, closeButton: false, className: 'hr-popup', maxWidth: '260px' }).setDOMContent(node));
      if (s.kind !== 'base') {
        popup.on('open', () => showRide(node, s, popup));
        popup.on('close', () => hideRide(popup));
        // The base has its house with the name already.
        names.current.stops.push({ type: 'Feature', properties: { name: tx(s.name), rank: NAME_RANK.stop }, geometry: { type: 'Point', coordinates: [s.lon, s.lat] } });
      }
      markers.current.push(new Marker({ element: el }).setLngLat([s.lon, s.lat]).setPopup(popup).addTo(map));
    });
    pushNames();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, p.days, p.selectedDayId, p.selectedDayNum, p.chapters, tx, t]);

  // Quest stars: main quests, side quests on the route, and ideas you can add with one click.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    questMarkers.current.forEach((m) => m.remove());
    questMarkers.current = [];
    names.current.quests = [];
    const planDayIds = new Set(p.days.map((d) => d.id));
    const dayOfQuest = new Map<string, string>();
    for (const d of trip.days) for (const s of d.stops) if (s.questId) dayOfQuest.set(s.questId, d.id);
    const f = p.filter;
    const act = (id: string, a: QuestAction, dayId?: string) => () => latest.current.p.onQuestAction(id, a, dayId);
    // While planning a day, only the ideas near it: the map stays readable. "Whole trip" shows them all.
    const selDay = p.days.find((d) => d.id === p.selectedDayId);
    const line = p.scope === 'day' && selDay ? dayCoords(selDay, p.routes[selDay.id]) : [];

    for (const q of p.quests) {
      const onDay = dayOfQuest.get(q.id);
      if (onDay === p.selectedDayId) continue; // shown as a numbered stop
      const cat = mapCategory(trip, q, planDayIds);
      if (!cat || !f[cat]) continue; // other way home, or filtered out
      if (f.tag !== 'all' && q.tag !== f.tag) continue;
      if ((cat === 'idea' || cat === 'skipped') && line.length > 1 && distanceToLineKm(q, line) > NEAR_KM) continue;
      const pin = cat === 'side' ? 'planned' : cat;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'qpin qpin-' + pin + (q.kind === 'main' && cat !== 'main' ? ' qpin-was-main' : '');
      el.innerHTML = STAR;
      el.setAttribute('aria-label', tx(q.name));
      const votes = q.votes.length && q.kind === 'side' ? `<div class="small">${escapeHtml(t('quest.wants', { n: q.votes.length }))}</div>` : '';
      const label = { main: t('quest.main'), side: t('legend.planned'), idea: t('legend.idea'), skipped: t('filter.skipped') }[cat];
      const head = `<div class="small muted">${escapeHtml(label)}${onDay ? ' · ' + escapeHtml(t('day')) + ' ' + dayNumber(trip, onDay) : ''}</div><b>${escapeHtml(tx(q.name))}</b>${q.desc ? `<div>${escapeHtml(tx(q.desc))}</div>` : ''}${votes}`;
      // Not planned: the day it fits best (and the selected day, if that works too), each with its detour.
      // Planned on another day: show that day, or move it to a day where it fits about as well.
      const fits = dayChoices(q, onDay);
      const choices = fits.map((f, i) => ({
        label: t(onDay ? 'map.moveDay' : 'map.addDay', { n: f.num }),
        sub: fitSub(f),
        over: f.over,
        primary: i === 0,
        onClick: act(q.id, 'plan', f.id),
      }));
      const buttons: PopButton[] = onDay
        ? [...choices, { label: t('map.showDay', { n: dayNumber(trip, onDay) }), primary: !choices.length, onClick: () => latest.current.p.onSelectDay(onDay) }]
        : [...choices, cat === 'skipped' ? { label: t('quest.restore'), onClick: act(q.id, 'restore') } : { label: t('quest.skip'), onClick: act(q.id, 'skip') }];
      buttons.push(q.kind === 'main' ? { label: t('kind.toSide'), onClick: act(q.id, 'side') } : { label: t('kind.toMain'), onClick: act(q.id, 'main') });
      const node = popupNode(head, buttons);
      const popup = track(new Popup({ offset: 16, className: 'hr-popup', maxWidth: '260px' }).setDOMContent(node));
      // The photo comes from the Wikipedia cache (loaded in the background for all places).
      popup.on('close', () => hideRide(popup));
      popup.on('open', () => {
        node.refresh();
        showRide(node, q, popup);
        refineFits(node, q, fits);
        const info = getWiki(photoRef(q.wiki));
        if (info?.thumb && !node.querySelector('.pop-photo')) {
          const img = document.createElement('img');
          img.className = 'pop-photo';
          img.alt = '';
          img.addEventListener('load', () => replace(popup));
          img.src = info.thumb;
          node.prepend(img);
          replace(popup);
        }
      });
      questMarkers.current.push(new Marker({ element: el }).setLngLat([q.lon, q.lat]).setPopup(popup).addTo(map));
      names.current.quests.push({ type: 'Feature', properties: { name: tx(q.name), rank: NAME_RANK[cat] ?? 3 }, geometry: { type: 'Point', coordinates: [q.lon, q.lat] } });
    }
    pushNames();
    requestWiki(p.quests.map((q) => photoRef(q.wiki) ?? '').filter(Boolean));
  }, [ready, trip, p.quests, p.days, p.routes, p.selectedDayId, p.selectedDayNum, p.filter, p.scope, t, tx]);

  // Where we sleep: a house for every stay of this plan, on every day. Click it to plan a day from there.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    stayMarkers.current.forEach((m) => m.remove());
    stayMarkers.current = [];
    const ids = p.days.map((d) => d.id);
    for (const b of stays(trip)) {
      if (!b.dayIds?.some((id) => ids.includes(id))) continue;
      const at = stayPoint(b, p.days);
      if (!at) continue;
      const runs = stayRuns(trip, b, p.variant);
      const nightsN = runs.reduce((a, r) => a + r.nights, 0);
      const when = runs.map((r) => `${fmtDate(r.date, lang, 'dm')} → ${fmtDate(r.until, lang, 'dm')}`).join(', ');
      // The days that start at this stay: the day after each of its nights.
      const from = ids.map((id, i) => (b.dayIds!.includes(id) && ids[i + 1] ? ids[i + 1] : null)).filter((x): x is string => !!x);
      const status = t(('status.' + b.status) as 'status.open');
      const head = `<div class="small muted">${escapeHtml(t('map.stay'))} · ${escapeHtml(nightsN === 1 ? t('booking.night') : t('booking.nights', { n: nightsN }))} · ${escapeHtml(when)}</div><b>${escapeHtml(tx(b.title))}</b><div class="pop-status pop-status-${toneOf(b)}">${escapeHtml(status)}</div><div class="small pop-hint">${escapeHtml(t('map.fromHere'))}</div>${from.length ? `<div class="small pop-from">${escapeHtml(t('map.planFrom'))}</div>` : ''}`;
      const popup = track(new Popup({ offset: [0, -40], className: 'hr-popup', maxWidth: '280px' }));
      const node = popupNode(head, [
        ...from.map((id) => ({
          label: `${t('day')} ${ids.indexOf(id) + 1}`,
          primary: id === p.selectedDayId,
          onClick: () => {
            popup.remove();
            latest.current.p.onSelectDay(id);
          },
        })),
        { label: t('map.openStays'), onClick: () => latest.current.p.onOpenStays() },
      ]);
      popup.setDOMContent(node);
      const el = stayPin(tx(b.title), toneOf(b), `${t('map.stay')}: ${tx(b.title)}`);
      // Click a house, then a place: the ride is measured from this stay.
      el.addEventListener('click', () => (fromStay.current = b.id));
      // Pinned at its corner, so the label runs to the right and the pointer marks the spot above the stop's pin.
      stayMarkers.current.push(new Marker({ element: el, anchor: 'bottom-left', offset: [-19, -16] }).setLngLat([at.lon, at.lat]).setPopup(popup).addTo(map));
    }
  }, [ready, trip, p.days, p.variant, p.selectedDayId, lang, t, tx]);

  // Challenges with a place (summits, swims, food) as small trophies.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    challengeMarkers.current.forEach((m) => m.remove());
    challengeMarkers.current = [];
    if (!p.filter.challenges) return;
    for (const c of p.challenges) {
      if (c.lat === undefined || c.lon === undefined) continue;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'cpin cpin-' + c.kind + (c.done.length ? ' cpin-done' : '');
      el.innerHTML = TROPHY;
      el.setAttribute('aria-label', tx(c.name));
      const head = `<div class="small muted">${escapeHtml(t(('ch.filter.' + c.kind) as 'ch.filter.sport'))} · ${escapeHtml(t('ch.points', { n: c.points }))}</div><b>${escapeHtml(tx(c.name))}</b><div>${escapeHtml(tx(c.desc))}</div>${c.in.length ? `<div class="small">${escapeHtml(t('ch.inCount', { n: c.in.length }))}</div>` : ''}`;
      const node = popupNode(head, [{ label: t('mapf.allChallenges'), onClick: () => latest.current.p.onOpenChallenges() }]);
      const popup = track(new Popup({ offset: 14, className: 'hr-popup', maxWidth: '260px' }).setDOMContent(node));
      challengeMarkers.current.push(new Marker({ element: el }).setLngLat([c.lon, c.lat]).setPopup(popup).addTo(map));
    }
  }, [ready, p.challenges, p.filter.challenges, t, tx]);

  // Name flags on and off.
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready && map.getLayer('hr-names')) map.setLayoutProperty('hr-names', 'visibility', p.filter.names ? 'visible' : 'none');
  }, [ready, p.filter.names]);

  // A new day measures from its own base again.
  useEffect(() => {
    fromStay.current = null;
  }, [p.selectedDayId]);

  // The other days' routes can be hidden to see the places better.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const id of ['hr-all-casing', 'hr-all', 'hr-all-approx', 'hr-all-hit']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', p.filter.routes ? 'visible' : 'none');
  }, [ready, p.filter.routes]);

  // Fit the selected day.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || playingRef.current) return;
    clickPopup.current?.remove();
    const day = p.days.find((d) => d.id === p.selectedDayId);
    if (!day) return;
    const b = boundsOf(dayCoords(day, p.routes[day.id]));
    if (b) map.fitBounds(b, { padding: p.padding, duration: 900, maxZoom: 12.5 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, p.selectedDayId]);

  // The day's base moved (a new stay address): show the day with its new start and end.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !p.refitTick) return;
    const day = p.days.find((d) => d.id === p.selectedDayId);
    const b = day && boundsOf(day.stops.map((s) => [s.lon, s.lat] as [number, number]));
    if (b) map.fitBounds(b, { padding: p.padding, duration: 900, maxZoom: 12.5 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, p.refitTick]);

  // Whole trip.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !p.overviewTick) return;
    const b = boundsOf(p.days.flatMap((d) => dayCoords(d, p.routes[d.id])));
    if (b) map.fitBounds(b, { padding: p.padding, duration: 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, p.overviewTick]);

  // Play the trip: a little bike rides every day of the plan, the camera follows day by day.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !p.playing) return;
    playingRef.current = true;
    clickPopup.current?.remove();
    let cancelled = false;
    let raf = 0;
    const el = document.createElement('div');
    el.className = 'bike-marker';
    el.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm13 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 14.5 9 9h5l4.5 5.5M14 9l-2-4h-2m4 4 1.5-2H18"/></svg>';
    const bike = new Marker({ element: el });
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const sel = map.getSource('hr-sel') as GeoJSONSource;

    const ride = (coords: LngLat[], color: string, ms: number) =>
      new Promise<void>((resolve) => {
        const cum = [0];
        for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]));
        const total = cum[cum.length - 1] || 1;
        const start = performance.now();
        const frame = (now: number) => {
          if (cancelled) return resolve();
          const k = Math.min(1, (now - start) / ms);
          const target = k * total;
          let i = 1;
          while (i < cum.length - 1 && cum[i] < target) i++;
          const seg = cum[i] - cum[i - 1] || 1;
          const f = Math.max(0, Math.min(1, (target - cum[i - 1]) / seg));
          const pos: LngLat = [coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * f, coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * f];
          bike.setLngLat(pos);
          sel.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { color, kind: 'road' }, geometry: { type: 'LineString', coordinates: [...coords.slice(0, i), pos] } }] });
          if (k < 1) raf = requestAnimationFrame(frame);
          else resolve();
        };
        raf = requestAnimationFrame(frame);
      });

    (async () => {
      const { days, routes, chapters, padding } = latest.current.p;
      let added = false;
      for (const d of days) {
        if (cancelled) return;
        latest.current.p.onPlayDay(d.id);
        const r = routes[d.id];
        const coords = r ? r.parts.flatMap((x) => x.coords) : [];
        if (coords.length < 2) {
          const b = boundsOf(d.stops.map((s) => [s.lon, s.lat]));
          if (b) map.fitBounds(b, { padding, duration: 800, maxZoom: 12 });
          sel.setData(EMPTY);
          await wait(1600);
          continue;
        }
        if (!added) {
          bike.setLngLat(coords[0]).addTo(map);
          added = true;
        }
        const b = boundsOf(coords);
        if (b) map.fitBounds(b, { padding, duration: 900, maxZoom: 11 });
        await wait(950);
        const color = chapters.find((c) => c.id === d.chapterId)?.color ?? '#14213D';
        await ride(coords, color, Math.min(4200, 1600 + (r?.km ?? 100) * 4));
        await wait(350);
      }
      if (!cancelled) latest.current.p.onPlayEnd();
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      bike.remove();
      playingRef.current = false;
    };
  }, [ready, p.playing]);

  // After playing, restore the full selected route.
  useEffect(() => {
    if (p.playing || !ready) return;
    const map = mapRef.current;
    const day = p.days.find((d) => d.id === p.selectedDayId);
    const r = day && p.routes[day.id];
    const color = p.chapters.find((c) => c.id === day?.chapterId)?.color ?? '#14213D';
    const src = map?.getSource('hr-sel') as GeoJSONSource | undefined;
    src?.setData({
      type: 'FeatureCollection',
      features: (r?.parts ?? []).map((part) => ({ type: 'Feature', properties: { color, kind: part.kind }, geometry: { type: 'LineString', coordinates: part.coords } })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.playing]);

  return (
    <div className="map-wrap">
      <div ref={box} className="map" role="region" aria-label={t('map.label')} />
      {failed && <div className="map-failed card">{t('map.failed')}</div>}
    </div>
  );
}
