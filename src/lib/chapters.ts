import type { Chapter, Day, Stop, Text, Trip, Variant } from '../types';
import { planDays, sharedDays, uid, variantDays } from './plan';
import { haversineKm } from './routing';
import { currencyAt, isStay, nightPlace } from './stays';

type Pt = { lat: number; lon: number };

/**
 * Chapters are named parts of the trip (the crossing, a stay at one base, the way home). A chapter is just a label on
 * its days: moving, splitting or joining chapters changes which days carry which label and in which order they come.
 * Dates and day numbers follow from the order of the days by themselves.
 */

export const CHAPTER_COLORS = ['#0065BD', '#2F7D4F', '#7B4FA0', '#B85C0E', '#0E7C7C', '#AD1457', '#B22234', '#14213D'];

export interface Run {
  chapterId: string;
  dayIds: string[];
}

/** Consecutive shared days (in every plan) with the same chapter. */
export function sharedRuns(trip: Trip): Run[] {
  const out: Run[] = [];
  for (const d of sharedDays(trip)) {
    const last = out[out.length - 1];
    if (last && last.chapterId === d.chapterId) last.dayIds.push(d.id);
    else out.push({ chapterId: d.chapterId, dayIds: [d.id] });
  }
  return out;
}

/** Puts the shared days back in the given order, keeping the days of both ways home after them. */
function setShared(trip: Trip, shared: Day[]) {
  trip.days = [...shared, ...trip.days.filter((d) => d.variant)];
  sortChapters(trip);
}

/** Moves a run of shared days so it becomes run number `to`. */
export function moveRunTo(trip: Trip, from: number, to: number) {
  const runs = sharedRuns(trip);
  if (from === to || from < 0 || to < 0 || from >= runs.length || to >= runs.length) return;
  const [r] = runs.splice(from, 1);
  runs.splice(to, 0, r);
  const byId = new Map(trip.days.map((d) => [d.id, d]));
  setShared(
    trip,
    runs.flatMap((x) => x.dayIds.map((id) => byId.get(id)!)),
  );
}

/** Chapter numbers follow the order in which chapters first appear (shared days, then way home A, then B). */
export function sortChapters(trip: Trip) {
  const order: string[] = [];
  for (const d of [...sharedDays(trip), ...variantDays(trip, 'A'), ...variantDays(trip, 'B')]) if (!order.includes(d.chapterId)) order.push(d.chapterId);
  const used = trip.chapters.filter((c) => order.includes(c.id));
  used.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  trip.chapters = used;
}

export function setChapter(trip: Trip, id: string, patch: Partial<Omit<Chapter, 'id'>>) {
  const c = trip.chapters.find((x) => x.id === id);
  if (c) Object.assign(c, patch);
}

/** A colour no chapter uses yet (or the least used one). */
export function freeColor(trip: Trip): string {
  const used = trip.chapters.map((c) => c.color.toUpperCase());
  return CHAPTER_COLORS.find((c) => !used.includes(c.toUpperCase())) ?? CHAPTER_COLORS[trip.chapters.length % CHAPTER_COLORS.length];
}

/**
 * Starts a new chapter at a day: that day and the following days of the same chapter in a row go to it. For a shared
 * day that also takes the chapter's days at the start of each way home (they come right after it in the plan).
 * Returns the new chapter's id.
 */
export function splitChapterAt(trip: Trip, dayId: string, name: Text, color = freeColor(trip)): string | null {
  const day = trip.days.find((d) => d.id === dayId);
  if (!day) return null;
  const cid = day.chapterId;
  const list = day.variant ? variantDays(trip, day.variant) : sharedDays(trip);
  const i = list.indexOf(day);
  // Splitting at the first day of a chapter would only rename it.
  if (i < 1 || list[i - 1].chapterId !== cid) return null;
  let end = i;
  while (end < list.length && list[end].chapterId === cid) end++;
  const take = list.slice(i, end).map((d) => d.id);
  // The run reaches the end of the shared days: its continuation on each way home comes along.
  if (!day.variant && end === list.length)
    for (const v of ['A', 'B'] as Variant[]) {
      const tail = variantDays(trip, v);
      for (let k = 0; k < tail.length && tail[k].chapterId === cid; k++) take.push(tail[k].id);
    }
  const id = uid('c');
  const old = trip.chapters.findIndex((c) => c.id === cid);
  trip.chapters.splice(old + 1, 0, { id, name, color, ...(trip.chapters[old]?.stay ? { stay: true } : {}) });
  for (const d of trip.days) if (take.includes(d.id)) d.chapterId = id;
  sortChapters(trip);
  return id;
}

/** All days of one chapter join another chapter; the first chapter disappears. */
export function mergeChapter(trip: Trip, fromId: string, intoId: string) {
  if (fromId === intoId || !trip.chapters.some((c) => c.id === intoId)) return;
  for (const d of trip.days) if (d.chapterId === fromId) d.chapterId = intoId;
  sortChapters(trip);
}

/** The chapter whose days come right before (or, for the first one, right after) this chapter's days. */
export function neighbourChapter(trip: Trip, id: string, dir: -1 | 1): string | undefined {
  for (const v of ['A', 'B'] as Variant[]) {
    const list = planDays(trip, v);
    const idx = dir < 0 ? list.findIndex((d) => d.chapterId === id) : list.map((d) => d.chapterId).lastIndexOf(id);
    if (idx < 0) continue;
    const step = list[idx + dir];
    if (step && step.chapterId !== id) return step.chapterId;
  }
  return undefined;
}

/** Removes a chapter: its days and places stay and join the chapter before it (the one after, for the first). */
export function removeChapter(trip: Trip, id: string): boolean {
  const into = neighbourChapter(trip, id, -1) ?? neighbourChapter(trip, id, 1);
  if (!into) return false;
  mergeChapter(trip, id, into);
  return true;
}

export interface NewChapter {
  name: Text;
  stay: boolean;
  days: number;
  /** The new days come after the last shared day of this chapter */
  afterChapterId: string;
  /** Where the crew stays (optional): the days start and end there */
  place?: { name: Text; lat: number; lon: number };
  color?: string;
  /** Titles for the new days */
  firstTitle: Text;
  dayTitle: Text;
}

/**
 * Adds a chapter of new days after a chapter. With a place, the first day rides there from where the day before
 * ended, and the day after the new chapter starts there instead. A stay chapter gets an open stay for its nights.
 * Returns the new chapter's id and its first day.
 */
export function addChapter(trip: Trip, c: NewChapter): { chapterId: string; dayIds: string[] } | null {
  const shared = sharedDays(trip);
  const lastIdx = shared.map((d) => d.chapterId).lastIndexOf(c.afterChapterId);
  if (lastIdx < 0 || c.days < 1) return null;
  const prev = shared[lastIdx];
  // Where the crew wakes up after that day: the stay of that night, or where the day ended.
  const last = prev.stops[prev.stops.length - 1];
  const night = trip.bookings.find((b) => isStay(b) && b.dayIds?.includes(prev.id) && b.lat !== undefined && b.lon !== undefined);
  const from = night ? { name: last && haversineKm(last, night as Pt) < 1 ? last.name : night.title, lat: night.lat!, lon: night.lon! } : last && { name: last.name, lat: last.lat, lon: last.lon };
  const base = c.place ?? from ?? null;
  const moved = !!c.place && !!from && haversineKm(from, c.place) > 0.5;
  const id = uid('c');
  const stop = (p: { name: Text; lat: number; lon: number }, kind: Stop['kind']): Stop => ({ id: uid('s'), name: p.name, lat: p.lat, lon: p.lon, kind });
  const days: Day[] = Array.from({ length: c.days }, (_, i) => {
    const ride = i === 0 && moved;
    return {
      id: uid('d'),
      chapterId: id,
      title: ride ? c.firstTitle : c.dayTitle,
      ...(ride ? {} : { noRiding: true }),
      stops: !base ? [] : ride ? [stop(from!, 'start'), stop(base, 'base')] : [stop(base, 'base'), stop(base, 'base')],
    };
  });
  // The day after starts where the crew now is.
  if (moved) {
    const next = shared[lastIdx + 1] ? [shared[lastIdx + 1]] : [variantDays(trip, 'A')[0], variantDays(trip, 'B')[0]];
    for (const d of next) {
      const first = d?.stops[0];
      if (first && haversineKm(first, from!) < 1) d!.stops[0] = { ...first, name: base!.name, lat: base!.lat, lon: base!.lon };
    }
  }
  const after = trip.chapters.findIndex((x) => x.id === c.afterChapterId);
  trip.chapters.splice(after + 1, 0, { id, name: c.name, color: c.color ?? freeColor(trip), ...(c.stay ? { stay: true } : {}) });
  trip.days.splice(trip.days.indexOf(prev) + 1, 0, ...days);
  if (c.stay) {
    const at = base ? nightPlace(days[days.length - 1]) : undefined;
    trip.bookings.push({
      id: uid('st'),
      type: 'bed',
      status: 'open',
      title: c.place?.name ?? c.name,
      currency: currencyAt(at),
      dayIds: days.map((d) => d.id),
      ...(at ? { lat: +at.lat.toFixed(5), lon: +at.lon.toFixed(5) } : {}),
    });
  }
  sortChapters(trip);
  return { chapterId: id, dayIds: days.map((d) => d.id) };
}

/** The ferry home is booked: adding days would need a different sailing. */
export function ferryHomeBooked(trip: Trip): boolean {
  const home = new Set([...variantDays(trip, 'A'), ...variantDays(trip, 'B')].map((d) => d.id));
  return trip.bookings.some((b) => !isStay(b) && b.type === 'ferry' && (b.status === 'booked' || b.status === 'deposit') && b.dayIds?.some((id) => home.has(id)));
}
