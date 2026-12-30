import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Day, RouteResult } from '../types';
import bundled from '../data/routes.json';
import { daySegments, ferryLeg, PACE, routeStops, segmentKey, straightLine } from './routing';

/**
 * Route cache: precomputed routes ship with the site (src/data/routes.json); routes for edited days
 * are fetched one at a time from the free routers and remembered in this browser.
 */

const LS_KEY = 'highland-run.routes.v1';
const MAX_SAVED = 80;

type Cache = Record<string, RouteResult>;

function loadSaved(): Cache {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || '{}');
  } catch {
    return {};
  }
}

const saved: Cache = loadSaved();
const cache: Cache = { ...(bundled as unknown as Cache), ...saved };
const pending = new Set<string>();
/** Routes asked for quietly (a "what if" for a popup): loading them does not redraw the plan, nor are they saved. */
const quiet = new Set<string>();
const unsaved = new Set<string>();
const waiting = new Map<string, (() => void)[]>();
const queue: { key: string; stops: { lat: number; lon: number }[] }[] = [];
const listeners = new Set<() => void>();
let version = 0;
let running = false;

function notify() {
  version++;
  listeners.forEach((l) => l());
}

function persist(key: string, r: RouteResult) {
  saved[key] = r;
  const keys = Object.keys(saved);
  if (keys.length > MAX_SAVED) delete saved[keys[0]];
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(saved));
  } catch {
    /* storage full: keep it in memory only */
  }
}

async function pump() {
  if (running) return;
  running = true;
  while (queue.length) {
    const { key, stops } = queue.shift()!;
    let r: RouteResult;
    try {
      r = await routeStops(stops);
    } catch {
      r = straightLine(stops);
    }
    cache[key] = r;
    pending.delete(key);
    waiting.get(key)?.forEach((f) => f());
    waiting.delete(key);
    if (quiet.delete(key)) {
      if (!r.approx) unsaved.add(key);
      continue;
    }
    if (!r.approx) persist(key, r);
    notify();
  }
  running = false;
}

function ensure(key: string, stops: { lat: number; lon: number }[], silent = false) {
  if (!silent) {
    // The plan needs a route that was only a "what if" so far: now it counts (and is kept).
    quiet.delete(key);
    if (unsaved.delete(key)) persist(key, cache[key]);
  }
  if (cache[key] || pending.has(key)) return;
  pending.add(key);
  if (silent) quiet.add(key);
  queue.push({ key, stops: stops.map((s) => ({ lat: s.lat, lon: s.lon })) });
  if (!silent) notify();
  void pump();
}

/** Throws away a cached route (e.g. to retry an approximate one). */
export function forgetRoute(key: string) {
  delete cache[key];
  delete saved[key];
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(saved));
  } catch {
    /* ignore */
  }
  notify();
}

export interface RoutePart {
  kind: 'road' | 'ferry';
  key: string;
  coords: [number, number][];
  km: number;
  min: number;
  approx?: boolean;
  pending?: boolean;
}

export interface DayRoute {
  dayId: string;
  parts: RoutePart[];
  /** riding distance, km */
  km: number;
  /** riding time incl. group pace, minutes */
  min: number;
  ferryMin: number;
  pending: boolean;
  approx: boolean;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function computeDayRoute(day: Day): DayRoute {
  const parts: RoutePart[] = daySegments(day).map((seg) => {
    const key = segmentKey(seg.stops);
    if (seg.kind === 'ferry') {
      const f = ferryLeg(seg.stops[0], seg.stops[1]);
      return { kind: 'ferry', key, coords: f.coords, km: f.km, min: f.min };
    }
    const r = cache[key];
    if (r) return { kind: 'road', key, coords: r.coords, km: r.km, min: r.min * PACE, approx: r.approx };
    const s = straightLine(seg.stops);
    return { kind: 'road', key, coords: s.coords, km: s.km, min: s.min * PACE, approx: true, pending: true };
  });
  const road = parts.filter((p) => p.kind === 'road');
  return {
    dayId: day.id,
    parts,
    km: road.reduce((a, p) => a + p.km, 0),
    min: road.reduce((a, p) => a + p.min, 0),
    ferryMin: parts.filter((p) => p.kind === 'ferry').reduce((a, p) => a + p.min, 0),
    pending: parts.some((p) => p.pending),
    approx: parts.some((p) => p.approx && !p.pending),
  };
}

/**
 * The route of a day as it would be (for example with one more stop), loaded through the same queue and cache as
 * the plan's routes: one request at a time, and adding the stop afterwards finds the route ready.
 */
export function dayRouteSoon(day: Day): Promise<DayRoute> {
  const loads: Promise<void>[] = [];
  for (const seg of daySegments(day)) {
    if (seg.kind !== 'road') continue;
    const key = segmentKey(seg.stops);
    ensure(key, seg.stops, true);
    if (!cache[key]) loads.push(new Promise((done) => waiting.set(key, [...(waiting.get(key) ?? []), done])));
  }
  return Promise.all(loads).then(() => computeDayRoute(day));
}

export function useDayRoutes(days: Day[]): Record<string, DayRoute> {
  const v = useSyncExternalStore(subscribe, () => version);
  useEffect(() => {
    for (const day of days) for (const seg of daySegments(day)) if (seg.kind === 'road') ensure(segmentKey(seg.stops), seg.stops);
  }, [days]);
  return useMemo(() => {
    const out: Record<string, DayRoute> = {};
    for (const d of days) out[d.id] = computeDayRoute(d);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, v]);
}
