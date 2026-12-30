import { useEffect, useRef, useState } from 'react';
import { Map as MLMap, Marker, NavigationControl, Popup, ScaleControl, type GeoJSONSource, type LngLatBoundsLike } from 'maplibre-gl';
import { STYLE, escapeHtml, firstSymbolLayer, recolor, stayPin, stayPoint, toneOf } from './mapKit';
import { stayRuns, stays } from '../lib/stays';
import type { Challenge, Chapter, Crossing, Day, Quest, Variant } from '../types';
import type { DayRoute } from '../lib/useRoutes';
import { addCostKm, dayNumber, distanceToLineKm, isOverLimit, kmLimit, mapCategory } from '../lib/plan';
import { fmtDate, fmtKm } from '../i18n';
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
  padding: Padding;
  playing: boolean;
  onPlayDay: (id: string) => void;
  onPlayEnd: () => void;
  onQuestAction: (questId: string, action: QuestAction) => void;
  onAddPoint: (p: PointPlace, where: 'day' | 'idea') => void;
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

type PopButton = { label: string | (() => string); primary?: boolean; onClick: () => void };

/**
 * Popup content with real buttons (MapLibre popups take DOM nodes). Labels and the info line can be functions:
 * they are filled in each time the popup opens (the km change depends on the day selected at that moment).
 */
function popupNode(html: string, buttons: PopButton[], info?: () => string): HTMLElement & { refresh: () => void } {
  const el = document.createElement('div') as HTMLDivElement & { refresh: () => void };
  el.className = 'pop';
  el.innerHTML = html;
  const infoEl = document.createElement('div');
  if (info) el.appendChild(infoEl);
  const fills: (() => void)[] = [];
  if (buttons.length) {
    const row = document.createElement('div');
    row.className = 'pop-actions';
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-small' + (b.primary ? ' btn-primary' : '');
      const fill = () => (btn.textContent = typeof b.label === 'function' ? b.label() : b.label);
      fill();
      fills.push(fill);
      btn.addEventListener('click', b.onClick);
      row.appendChild(btn);
    }
    el.appendChild(row);
  }
  el.refresh = () => {
    fills.forEach((f) => f());
    if (info) infoEl.innerHTML = info();
  };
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
  const latest = useRef({ p, t, lang, trip });
  latest.current = { p, t, lang, trip };

  /** What adding a place to the selected day would do: extra km (rough) and the day's length before and after. */
  const estimate = (pt: { lat: number; lon: number }) => {
    const { p: cur, trip: tr } = latest.current;
    const day = cur.days.find((d) => d.id === cur.selectedDayId);
    if (!day) return null;
    const cost = addCostKm(day.stops, pt);
    const r = cur.routes[day.id];
    const before = !day.noRiding && r ? r.km : undefined;
    const after = before !== undefined ? before + cost : undefined;
    return { cost, before, after, over: after !== undefined && isOverLimit(tr, after) };
  };
  const addLabel = (pt: { lat: number; lon: number }, move = false) => {
    const { p: cur, t: tr } = latest.current;
    const e = estimate(pt);
    const n = cur.selectedDayNum;
    if (!e || e.cost < 3) return tr(move ? 'map.moveToDay' : 'map.addToDay', { n });
    return tr(move ? 'map.moveToDayKm' : 'map.addToDayKm', { n, km: Math.round(e.cost) });
  };
  const kmInfo = (pt: { lat: number; lon: number }) => {
    const { p: cur, t: tr, lang: lg, trip: tp } = latest.current;
    const e = estimate(pt);
    if (!e || e.before === undefined || e.after === undefined || e.cost < 3) return '';
    return `<div class="pop-km${e.over ? ' over' : ''}">${escapeHtml(tr('day'))} ${cur.selectedDayNum}: ${escapeHtml(fmtKm(e.before, lg))} → ${escapeHtml(fmtKm(e.after, lg, true))}${e.over ? '<br>' + escapeHtml(tr('map.overLimit', { limit: kmLimit(tp) })) : ''}</div>`;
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
      map.on('mouseenter', 'hr-all-hit', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'hr-all-hit', () => (map.getCanvas().style.cursor = ''));
      setReady(true);
    });

    // A click on a route line opens that day; a click anywhere else offers to add a place there.
    map.on('click', (e) => {
      if (playingRef.current) return;
      // Pins and stars open their own popup (MapLibre handles that on this same click).
      if ((e.originalEvent.target as HTMLElement | null)?.closest?.('.maplibregl-marker, .maplibregl-popup')) return;
      const { p: cur, t: tr, lang: lg } = latest.current;
      const hit = map.getLayer('hr-all-hit') ? map.queryRenderedFeatures(e.point, { layers: ['hr-all-hit'] }) : [];
      const dayId = hit[0]?.properties?.dayId;
      if (dayId && dayId !== cur.selectedDayId) {
        cur.onSelectDay(dayId);
        return;
      }
      const { lat, lng } = e.lngLat;
      const place: PointPlace = { name: tr('map.pinName'), lat, lon: lng };
      const node = popupNode(
        `<div class="small muted">${escapeHtml(tr('map.addHere'))}</div><b class="pop-name">${escapeHtml(tr('search.loading'))}</b>`,
        [
          { label: () => addLabel(place), primary: true, onClick: () => (latest.current.p.onAddPoint(place, 'day'), clickPopup.current?.remove()) },
          { label: tr('map.saveIdea'), onClick: () => (latest.current.p.onAddPoint(place, 'idea'), clickPopup.current?.remove()) },
        ],
        () => kmInfo(place),
      );
      clickPopup.current?.remove();
      clickPopup.current = new Popup({ offset: 6, className: 'hr-popup', maxWidth: '260px' }).setLngLat(e.lngLat).setDOMContent(node).addTo(map);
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
    });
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
      const popup = new Popup({ offset: 18, closeButton: false, className: 'hr-popup', maxWidth: '260px' }).setDOMContent(node);
      markers.current.push(new Marker({ element: el }).setLngLat([s.lon, s.lat]).setPopup(popup).addTo(map));
    });
  }, [ready, p.days, p.selectedDayId, p.selectedDayNum, p.chapters, tx, t]);

  // Quest stars: main quests, side quests on the route, and ideas you can add with one click.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    questMarkers.current.forEach((m) => m.remove());
    questMarkers.current = [];
    const planDayIds = new Set(p.days.map((d) => d.id));
    const dayOfQuest = new Map<string, string>();
    for (const d of trip.days) for (const s of d.stops) if (s.questId) dayOfQuest.set(s.questId, d.id);
    const f = p.filter;
    const act = (id: string, a: QuestAction) => () => latest.current.p.onQuestAction(id, a);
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
      // Planned on another day: move it here. Not planned: add it here. Both show what it does to the day.
      const buttons: PopButton[] = onDay
        ? [
            { label: () => addLabel(q, true), primary: true, onClick: act(q.id, 'plan') },
            { label: t('map.showDay', { n: dayNumber(trip, onDay) }), onClick: () => latest.current.p.onSelectDay(onDay) },
          ]
        : [
            { label: () => addLabel(q), primary: true, onClick: act(q.id, 'plan') },
            cat === 'skipped' ? { label: t('quest.restore'), onClick: act(q.id, 'restore') } : { label: t('quest.skip'), onClick: act(q.id, 'skip') },
          ];
      buttons.push(q.kind === 'main' ? { label: t('kind.toSide'), onClick: act(q.id, 'side') } : { label: t('kind.toMain'), onClick: act(q.id, 'main') });
      const node = popupNode(head, buttons, () => kmInfo(q));
      const popup = new Popup({ offset: 16, className: 'hr-popup', maxWidth: '260px' }).setDOMContent(node);
      // The photo comes from the Wikipedia cache (loaded in the background for all places).
      popup.on('open', () => {
        node.refresh();
        const info = getWiki(photoRef(q.wiki));
        if (info?.thumb && !node.querySelector('.pop-photo')) {
          const img = document.createElement('img');
          img.className = 'pop-photo';
          img.src = info.thumb;
          img.alt = '';
          node.prepend(img);
        }
      });
      questMarkers.current.push(new Marker({ element: el }).setLngLat([q.lon, q.lat]).setPopup(popup).addTo(map));
    }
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
      const head = `<div class="small muted">${escapeHtml(t('map.stay'))} · ${escapeHtml(nightsN === 1 ? t('booking.night') : t('booking.nights', { n: nightsN }))} · ${escapeHtml(when)}</div><b>${escapeHtml(tx(b.title))}</b><div class="pop-status pop-status-${toneOf(b)}">${escapeHtml(status)}</div>${from.length ? `<div class="small pop-from">${escapeHtml(t('map.planFrom'))}</div>` : ''}`;
      const popup = new Popup({ offset: [0, -40], className: 'hr-popup', maxWidth: '280px' });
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
      const popup = new Popup({ offset: 14, className: 'hr-popup', maxWidth: '260px' }).setDOMContent(node);
      challengeMarkers.current.push(new Marker({ element: el }).setLngLat([c.lon, c.lat]).setPopup(popup).addTo(map));
    }
  }, [ready, p.challenges, p.filter.challenges, t, tx]);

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
