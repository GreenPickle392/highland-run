import type { Day, RouteResult, Stop } from '../types';

/**
 * Routing without any API key:
 *  1. Valhalla on the FOSSGIS server (OpenStreetMap Germany) with the real motorcycle profile,
 *  2. OSRM demo server as a fallback,
 *  3. a straight-line estimate when both are unreachable (marked approx).
 * Only type imports here, so Node can run this file directly (scripts/precompute-routes.mjs).
 */

/** Group riding is slower than a router thinks: breaks, regrouping, photo stops. */
export const PACE = 1.25;

const VALHALLA = 'https://valhalla1.openstreetmap.de/route';
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';

type Pt = { lat: number; lon: number };

export type Segment = { kind: 'road'; stops: Stop[] } | { kind: 'ferry'; stops: [Stop, Stop] };

/** Splits a day's stops into road segments and ferry legs (a stop with ferryToNext starts a ferry leg). */
export function daySegments(day: Day): Segment[] {
  if (day.noRiding || day.stops.length < 2) return [];
  const segs: Segment[] = [];
  let cur: Stop[] = [];
  day.stops.forEach((s, i) => {
    cur.push(s);
    const next = day.stops[i + 1];
    if (s.ferryToNext && next) {
      if (cur.length > 1) segs.push({ kind: 'road', stops: cur });
      segs.push({ kind: 'ferry', stops: [s, next] });
      cur = [];
    }
  });
  if (cur.length > 1) segs.push({ kind: 'road', stops: cur });
  return segs;
}

export function segmentKey(stops: Pt[]): string {
  return stops.map((s) => s.lon.toFixed(5) + ',' + s.lat.toFixed(5)).join(';');
}

export function haversineKm(a: Pt, b: Pt): number {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Decodes a Google-style encoded polyline (Valhalla uses precision 6) into [lon, lat] pairs. */
export function decodePolyline(str: string, precision = 6): [number, number][] {
  const factor = Math.pow(10, precision);
  const out: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;
  while (index < str.length) {
    for (const which of [0, 1]) {
      let result = 0;
      let shift = 0;
      let byte: number;
      do {
        byte = str.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta;
      else lon += delta;
    }
    out.push([lon / factor, lat / factor]);
  }
  return out;
}

/** Douglas–Peucker line simplification (tolerance in degrees), iterative so long routes cannot overflow the stack. */
export function simplify(coords: [number, number][], tol: number): [number, number][] {
  if (coords.length <= 2) return coords.slice();
  const keep = new Uint8Array(coords.length);
  keep[0] = 1;
  keep[coords.length - 1] = 1;
  const stack: [number, number][] = [[0, coords.length - 1]];
  const tol2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = coords[a];
    const [bx, by] = coords[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let maxD = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = coords[i];
      let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px;
      const ey = ay + t * dy - py;
      const d = ex * ex + ey * ey;
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (idx > 0 && maxD > tol2) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return coords.filter((_, i) => keep[i]);
}

export function roundCoords(coords: [number, number][], digits = 5): [number, number][] {
  const f = Math.pow(10, digits);
  return coords.map(([x, y]) => [Math.round(x * f) / f, Math.round(y * f) / f]);
}

/** Keeps stored routes small but smooth at street level. */
export function compact(r: RouteResult): RouteResult {
  return { ...r, coords: roundCoords(simplify(r.coords, 0.00012)), km: Math.round(r.km * 10) / 10, min: Math.round(r.min) };
}

export async function fetchValhalla(stops: Pt[], signal?: AbortSignal, headers?: Record<string, string>): Promise<RouteResult> {
  const body = {
    locations: stops.map((s) => ({ lat: s.lat, lon: s.lon, type: 'break' })),
    costing: 'motorcycle',
    units: 'kilometers',
    directions_type: 'none',
  };
  const res = await fetch(VALHALLA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error('Valhalla ' + res.status);
  const j = await res.json();
  const legs: { shape: string }[] = j?.trip?.legs ?? [];
  if (!legs.length) throw new Error('Valhalla: no route');
  const coords: [number, number][] = [];
  legs.forEach((leg, i) => {
    const pts = decodePolyline(leg.shape, 6);
    coords.push(...(i === 0 ? pts : pts.slice(1)));
  });
  return { coords, km: j.trip.summary.length, min: j.trip.summary.time / 60 };
}

export async function fetchOsrm(stops: Pt[], signal?: AbortSignal, headers?: Record<string, string>): Promise<RouteResult> {
  const url = OSRM + stops.map((s) => s.lon.toFixed(6) + ',' + s.lat.toFixed(6)).join(';') + '?overview=full&geometries=geojson';
  const res = await fetch(url, { signal, headers });
  if (!res.ok) throw new Error('OSRM ' + res.status);
  const j = await res.json();
  const r = j?.routes?.[0];
  if (!r) throw new Error('OSRM: no route');
  return { coords: r.geometry.coordinates, km: r.distance / 1000, min: r.duration / 60 };
}

/** Straight lines between the stops, distance padded by 30% for curvy roads, 60 km/h. */
export function straightLine(stops: Pt[]): RouteResult {
  let km = 0;
  for (let i = 1; i < stops.length; i++) km += haversineKm(stops[i - 1], stops[i]);
  km *= 1.3;
  return { coords: stops.map((s) => [s.lon, s.lat]), km, min: km, approx: true };
}

export async function routeStops(stops: Pt[], opts: { signal?: AbortSignal; headers?: Record<string, string> } = {}): Promise<RouteResult> {
  try {
    return compact(await fetchValhalla(stops, opts.signal, opts.headers));
  } catch (e) {
    if (opts.signal?.aborted) throw e;
  }
  try {
    return compact(await fetchOsrm(stops, opts.signal, opts.headers));
  } catch (e) {
    if (opts.signal?.aborted) throw e;
  }
  return straightLine(stops);
}

/** A ferry leg is drawn as a straight dashed line; it does not count as riding. */
export function ferryLeg(a: Pt, b: Pt): RouteResult {
  const km = haversineKm(a, b);
  return { coords: [[a.lon, a.lat], [b.lon, b.lat]], km, min: Math.max(30, (km / 30) * 60) };
}

/**
 * Riding minutes from each source to each target (the router's time, without the group pace), or null where no
 * road was found. Valhalla's motorcycle profile first; gaps are filled from the OSRM demo server.
 */
export async function rideMatrix(sources: Pt[], targets: Pt[], signal?: AbortSignal): Promise<(number | null)[][]> {
  const out: (number | null)[][] = sources.map(() => targets.map(() => null));
  const at = (p: Pt) => ({ lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5) });
  try {
    const json = JSON.stringify({ sources: sources.map(at), targets: targets.map(at), costing: 'motorcycle' });
    const r = await fetch(VALHALLA.replace(/\/route$/, '/sources_to_targets') + '?json=' + encodeURIComponent(json), { signal });
    if (r.ok) {
      const j = (await r.json()) as { sources_to_targets: unknown };
      type Cell = { from_index: number; to_index: number; time: number | null };
      for (const c of ([j.sources_to_targets].flat(2) as Cell[]))
        if (c && typeof c.time === 'number' && out[c.from_index]) out[c.from_index][c.to_index] = c.time / 60;
    }
  } catch (e) {
    if (signal?.aborted) throw e;
  }
  if (!out.some((row) => row.includes(null))) return out;
  try {
    const pts = [...sources, ...targets].map((p) => p.lon.toFixed(5) + ',' + p.lat.toFixed(5)).join(';');
    const src = sources.map((_, i) => i).join(';');
    const dst = targets.map((_, i) => i + sources.length).join(';');
    const r = await fetch(OSRM.replace('/route/', '/table/') + pts + `?sources=${src}&destinations=${dst}&annotations=duration`, { signal });
    if (r.ok) {
      const j = (await r.json()) as { durations?: (number | null)[][] };
      j.durations?.forEach((row, i) => row.forEach((v, k) => {
        if (out[i]?.[k] === null && typeof v === 'number') out[i][k] = v / 60;
      }));
    }
  } catch (e) {
    if (signal?.aborted) throw e;
  }
  return out;
}
