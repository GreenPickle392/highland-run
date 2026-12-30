import type { Day, StopKind } from '../types';
import type { DayRoute } from './useRoutes';
import { daySegments, haversineKm, PACE } from './routing';
import { ROAD_FACTOR } from './plan';

/**
 * Times work themselves out: the day starts at the first stop's time (09:00 when empty), then each leg takes its
 * riding time and each stop its usual length. A time someone typed in is fixed (a ferry, a booked ticket): the plan
 * waits for it, or says how late the crew would be.
 */

/** Minutes spent at a stop of each kind. */
export const DWELL: Record<StopKind, number> = { start: 0, base: 15, stop: 15, fuel: 15, food: 60, sight: 45, ferry: 30 };
export const DEFAULT_START = 9 * 60;

export interface StopTime {
  /** Minutes after midnight */
  min: number;
  fixed: boolean;
  /** Arriving this many minutes after a fixed time */
  late?: number;
}

/** "9:30", "09:30" or "9.30" in minutes; null when it is not a time. */
export function parseTime(s?: string): number | null {
  const m = s?.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return null;
  const h = +m[1];
  const mi = +m[2];
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}

export function fmtTime(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

type LonLat = [number, number];

/** Index of the line point nearest to p, searching from `from` on. */
function nearest(line: LonLat[], p: { lat: number; lon: number }, from: number): number {
  let best = from;
  let bestD = Infinity;
  const c = Math.cos((p.lat * Math.PI) / 180) ** 2;
  for (let k = from; k < line.length; k++) {
    const d = (line[k][0] - p.lon) ** 2 * c + (line[k][1] - p.lat) ** 2;
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}

/** Riding minutes of each leg (stop i to i + 1): the route's time shared out by distance along the road. */
export function legMinutes(day: Day, route?: DayRoute): number[] {
  const n = day.stops.length;
  const legs: number[] = new Array(Math.max(0, n - 1)).fill(0);
  if (day.noRiding || n < 2) return legs;
  const segs = daySegments(day);
  let at = 0; // index of the segment's first stop
  segs.forEach((seg, k) => {
    const part = route?.parts[k];
    if (seg.kind === 'ferry') {
      legs[at] = part?.min ?? 30;
      at += 1;
      return;
    }
    const st = seg.stops;
    const line = part?.coords ?? [];
    const along: number[] = [0];
    if (line.length >= 2) {
      const cum: number[] = [0];
      for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + haversineKm({ lon: line[i - 1][0], lat: line[i - 1][1] }, { lon: line[i][0], lat: line[i][1] }));
      let idx = 0;
      for (let i = 1; i < st.length; i++) {
        idx = nearest(line, st[i], idx);
        along.push(Math.max(along[i - 1], cum[idx]));
      }
    } else for (let i = 1; i < st.length; i++) along.push(along[i - 1] + haversineKm(st[i - 1], st[i]));
    const total = along[along.length - 1];
    // Without a route yet: straight line by road factor at about 55 km/h, at the group's pace.
    const minutes = part?.min ?? (total * ROAD_FACTOR * 60 * PACE) / 55;
    for (let i = 1; i < st.length; i++) legs[at + i - 1] = total > 0 ? (minutes * (along[i] - along[i - 1])) / total : minutes / (st.length - 1);
    at += st.length - 1;
    // A road segment that ends where a ferry starts continues from that stop.
    if (segs[k + 1]?.kind !== 'ferry') at += 1;
  });
  return legs;
}

const round5 = (m: number) => Math.round(m / 5) * 5;

/** The time at every stop. Days without riding only show the times someone typed in. */
export function stopTimes(day: Day, route?: DayRoute): (StopTime | null)[] {
  const n = day.stops.length;
  if (!n) return [];
  if (day.noRiding) return day.stops.map((s) => (parseTime(s.time) !== null ? { min: parseTime(s.time)!, fixed: true } : null));
  const legs = legMinutes(day, route);
  const first = parseTime(day.stops[0].time);
  const out: (StopTime | null)[] = [{ min: first ?? DEFAULT_START, fixed: first !== null }];
  let depart = first ?? DEFAULT_START;
  for (let i = 1; i < n; i++) {
    const s = day.stops[i];
    const arrive = depart + legs[i - 1];
    const fixed = parseTime(s.time);
    if (fixed !== null) {
      const late = round5(arrive - fixed);
      out.push({ min: fixed, fixed: true, ...(late >= 10 ? { late } : {}) });
    } else out.push({ min: round5(arrive), fixed: false });
    const dwell = i < n - 1 ? (s.ferryToNext ? DWELL.ferry : DWELL[s.kind]) : 0;
    depart = Math.max(arrive, fixed ?? arrive) + dwell;
  }
  return out;
}
