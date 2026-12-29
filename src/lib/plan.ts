import type { Booking, Challenge, Day, PackItem, Poll, PollOption, Quest, Stop, StopKind, Text, Trip, Variant } from '../types';
import { haversineKm } from './routing';

/* ---------- polls ---------- */

/** The option with strictly the most votes, or null on a tie / no votes. */
export function pollLeader(poll: Poll): PollOption | null {
  let best: PollOption | null = null;
  let tie = false;
  for (const o of poll.options) {
    if (!best || o.votes.length > best.votes.length) {
      best = o;
      tie = false;
    } else if (o.votes.length === best.votes.length) {
      tie = true;
    }
  }
  return best && best.votes.length > 0 && !tie ? best : null;
}

/** A poll is decided once its leader has more than half of all riders, or it was closed with a leader. */
export function pollDecided(poll: Poll, riderCount: number): boolean {
  const lead = pollLeader(poll);
  if (!lead) return false;
  return !!poll.closed || lead.votes.length > riderCount / 2;
}

export function variantPoll(trip: Trip): Poll | undefined {
  return trip.polls.find((p) => p.kind === 'variant');
}

/** Which way home the crew is leaning towards (A when undecided). */
export function leadingVariant(trip: Trip): Variant {
  const p = variantPoll(trip);
  const lead = p ? pollLeader(p) : null;
  return lead?.id === 'B' ? 'B' : 'A';
}

/* ---------- days and dates ---------- */

export function sharedDays(trip: Trip): Day[] {
  return trip.days.filter((d) => !d.variant);
}

export function variantDays(trip: Trip, variant: Variant): Day[] {
  return trip.days.filter((d) => d.variant === variant);
}

/** The days of one plan, in order: shared days, then the days of the chosen return option. */
export function planDays(trip: Trip, variant: Variant): Day[] {
  return [...sharedDays(trip), ...variantDays(trip, variant)];
}

export function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** Date of every day: day 1 is startDate, the others follow in order; both return options continue after the shared days. */
export function dayDates(trip: Trip): Record<string, string> {
  const out: Record<string, string> = {};
  const shared = sharedDays(trip);
  shared.forEach((d, i) => (out[d.id] = addDaysIso(trip.startDate, i)));
  for (const v of ['A', 'B'] as Variant[]) variantDays(trip, v).forEach((d, i) => (out[d.id] = addDaysIso(trip.startDate, shared.length + i)));
  return out;
}

/** Whole days from one ISO date to another (b − a). */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/** The date the plan ends (arrival home) for one way home. */
export function endDate(trip: Trip, variant: Variant): string {
  return addDaysIso(trip.startDate, Math.max(0, planDays(trip, variant).length - 1));
}

/** The days of one chapter in one plan, in order. */
export function chapterDays(trip: Trip, chapterId: string, variant: Variant): Day[] {
  return planDays(trip, variant).filter((d) => d.chapterId === chapterId);
}

/** The chapter where a different end date adds or removes days: the last stay at a base. */
export function lastStayChapter(trip: Trip): string | undefined {
  return [...trip.chapters].reverse().find((c) => c.stay)?.id;
}

const hasFerry = (d: Day) => d.stops.some((s) => s.kind === 'ferry');

/**
 * Adds a free day at the end of a chapter (as the plan for this way home shows it).
 * The new day belongs to the same plan(s) as the day before it. Returns its id.
 */
export function addChapterDay(trip: Trip, chapterId: string, variant: Variant, title: Text): string | null {
  const days = chapterDays(trip, chapterId, variant);
  const last = days[days.length - 1];
  return last ? addDayAfter(trip, last.id, title) : null;
}

/**
 * Removes the emptiest day of a chapter. Never the chapter's first day (the ride in), never a day with a ferry,
 * and never the last day that is left. Days only this way home has go first (the other plan stays as it is),
 * then days without main quests and with fewest sights, later days before earlier ones.
 */
export function removeChapterDay(trip: Trip, chapterId: string, variant: Variant): Day | null {
  const days = chapterDays(trip, chapterId, variant);
  if (days.length <= 1) return null;
  const main = new Set(trip.quests.filter((q) => q.kind === 'main').map((q) => q.id));
  const score = (d: Day, i: number) =>
    (d.variant ? 0 : 1000) +
    d.stops.filter((s) => s.questId && main.has(s.questId)).length * 500 +
    d.stops.filter((s) => s.kind === 'sight' || s.questId).length * 30 +
    d.stops.length * 2 -
    i;
  const ranked = days
    .map((d, i) => ({ d, i }))
    .filter(({ d, i }) => i > 0 && !hasFerry(d))
    .sort((a, b) => score(a.d, a.i) - score(b.d, b.i));
  const best = ranked[0]?.d;
  if (!best) return null;
  deleteDay(trip, best.id);
  return best;
}

/** Moves the end of one way home to a new date by adding or removing days at the last base. Returns how many days changed. */
export function setEndDate(trip: Trip, variant: Variant, iso: string, newTitle: Text): number {
  const chapterId = lastStayChapter(trip);
  if (!chapterId) return 0;
  let delta = daysBetween(endDate(trip, variant), iso);
  let changed = 0;
  while (delta > 0 && addChapterDay(trip, chapterId, variant, newTitle)) {
    delta--;
    changed++;
  }
  while (delta < 0 && removeChapterDay(trip, chapterId, variant)) {
    delta++;
    changed--;
  }
  return changed;
}

/** The day the ferry home leaves on (first day of the way home with a ferry stop). */
export function ferryHomeDay(trip: Trip, variant: Variant): Day | undefined {
  return variantDays(trip, variant).find(hasFerry);
}

/* ---------- bookings follow the plan ---------- */

const sleepKey = (d: Day) => (typeof d.sleep === 'string' ? d.sleep : d.sleep?.en ?? '').trim().toLowerCase();

/** Nights in a row at the same place, starting with the night of this day, in the plan for this way home. */
export function stayNights(trip: Trip, dayId: string, variant: Variant): number {
  const days = planDays(trip, variant);
  const i = days.findIndex((d) => d.id === dayId);
  if (i < 0) return 0;
  const key = sleepKey(days[i]);
  if (!key) return 1;
  let n = 0;
  while (i + n < days.length && sleepKey(days[i + n]) === key) n++;
  return n;
}

export interface BookingDate {
  /** Set when the date only applies to one way home */
  variant?: Variant;
  dayId: string;
  date: string;
  nights?: number;
  /** Check-out date for beds */
  until?: string;
}

/** The dates of a booking, worked out from the days it is linked to. One entry per way home where they differ. */
export function bookingDates(trip: Trip, b: Booking): BookingDate[] {
  const dates = dayDates(trip);
  const out: BookingDate[] = [];
  for (const id of b.dayIds ?? []) {
    const day = trip.days.find((d) => d.id === id);
    if (!day) continue;
    const date = dates[id];
    if (b.type !== 'bed') {
      out.push({ dayId: id, date, ...(day.variant ? { variant: day.variant } : {}) });
      continue;
    }
    const variants: Variant[] = day.variant ? [day.variant] : ['A', 'B'];
    const per = variants.map((v) => ({ v, n: stayNights(trip, id, v) }));
    const same = per.every((x) => x.n === per[0].n);
    for (const x of same ? [per[0]] : per) {
      out.push({ dayId: id, date, nights: x.n, until: addDaysIso(date, x.n), ...(day.variant || !same ? { variant: x.v } : {}) });
    }
  }
  return out;
}

/* ---------- packing and challenges ---------- */

/** What a rider still has to pack: their own items (minus the ones they skip) and the group kit they bring. */
/** Camping kit counts once a campsite option leads the vote on where we sleep. */
export function campingOn(trip: Trip): boolean {
  const poll = trip.polls.find((p) => p.id === 'sleep');
  const lead = poll ? pollLeader(poll) : null;
  return lead?.id === 'camping' || lead?.id === 'mix';
}

/** The packing items that count: camping kit only when the crew camps. */
export function activePacking(trip: Trip): PackItem[] {
  const camping = campingOn(trip);
  return trip.packing.filter((it) => camping || it.cat !== 'camping');
}

export function packProgress(trip: Trip, riderId: string | null): { done: number; total: number } {
  if (!riderId) return { done: 0, total: 0 };
  let done = 0;
  let total = 0;
  for (const it of activePacking(trip)) {
    if (it.group) {
      if (it.bringer !== riderId) continue;
    } else if (it.skip?.includes(riderId)) continue;
    total++;
    if (it.done.includes(riderId)) done++;
  }
  return { done, total };
}

/** Group kit nobody has said they bring yet. */
export function unassignedGroupKit(trip: Trip): PackItem[] {
  return activePacking(trip).filter((it) => it.group && !it.bringer);
}

/** Points per rider from the challenges they did, best first. */
export function leaderboard(trip: Trip): { riderId: string; points: number; count: number }[] {
  return trip.riders
    .map((r) => {
      const mine = trip.challenges.filter((c) => c.done.includes(r.id));
      return { riderId: r.id, points: mine.reduce((a, c) => a + c.points, 0), count: mine.length };
    })
    .sort((a, b) => b.points - a.points || b.count - a.count);
}

/** Challenges with a place near this day's stops or route (straight-line km). */
export function challengesNear(trip: Trip, day: Day, coords: [number, number][] = [], km = 20): Challenge[] {
  return trip.challenges.filter((c) => {
    if (c.lat === undefined || c.lon === undefined) return false;
    const p = { lat: c.lat, lon: c.lon };
    if (day.stops.some((s) => haversineKm(s, p) <= km)) return true;
    return coords.length > 0 && distanceToLineKm(p, coords) <= km / 2;
  });
}

/** Day number within its plan (1-based). */
export function dayNumber(trip: Trip, dayId: string): number {
  const d = trip.days.find((x) => x.id === dayId);
  if (!d) return 0;
  return planDays(trip, d.variant ?? 'A').findIndex((x) => x.id === dayId) + 1;
}

/* ---------- quests and places ---------- */

export type QuestState = 'planned' | 'idea' | 'skipped';

/** The day a quest is on (a stop links to it), or null. */
export function questDay(trip: Trip, questId: string): Day | null {
  return trip.days.find((d) => d.stops.some((s) => s.questId === questId)) ?? null;
}

export function questState(trip: Trip, q: Quest): QuestState {
  if (questDay(trip, q.id)) return 'planned';
  return q.skipped ? 'skipped' : 'idea';
}

/** "Crew favourite" once 60% of the riders want it (5 of 8). */
export function favouriteThreshold(riderCount: number): number {
  return Math.max(1, Math.ceil(riderCount * 0.6));
}

/** Shortest straight-line distance (km) from a point to a line given as [lon, lat] pairs. */
export function distanceToLineKm(p: { lat: number; lon: number }, coords: [number, number][]): number {
  if (!coords.length) return Infinity;
  let best = Infinity;
  // Points are dense enough (≤ ~1 km apart after simplification on curvy roads) for a point-to-vertex check.
  for (const [lon, lat] of coords) {
    const d = haversineKm(p, { lat, lon });
    if (d < best) best = d;
  }
  return best;
}

/**
 * Where a new stop fits best: the position that adds the least straight-line detour.
 * Never between a stop and the ferry it takes, and never before the first stop (the day's start).
 */
export function bestInsertIndex(stops: Stop[], p: { lat: number; lon: number }): number {
  if (stops.length === 0) return 0;
  if (stops.length === 1) return 1;
  let best = stops.length - 1;
  let bestCost = Infinity;
  for (let i = 0; i < stops.length - 1; i++) {
    if (stops[i].ferryToNext) continue;
    const cost = haversineKm(stops[i], p) + haversineKm(p, stops[i + 1]) - haversineKm(stops[i], stops[i + 1]);
    if (cost < bestCost) {
      bestCost = cost;
      best = i + 1;
    }
  }
  return best;
}

export function uid(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
}

/* ---------- changes (run inside store.update on a draft) ---------- */

export interface NewPlace {
  name: Text;
  lat: number;
  lon: number;
  kind?: StopKind;
  questId?: string;
  note?: Text;
}

/** Adds a place to a day where it makes the smallest detour. Returns the new stop. */
export function addPlaceToDay(trip: Trip, dayId: string, place: NewPlace): Stop | null {
  const day = trip.days.find((d) => d.id === dayId);
  if (!day) return null;
  const stop: Stop = {
    id: uid('s'),
    name: place.name,
    lat: place.lat,
    lon: place.lon,
    kind: place.kind ?? 'sight',
    ...(place.questId ? { questId: place.questId } : {}),
    ...(place.note ? { note: place.note } : {}),
  };
  day.stops.splice(bestInsertIndex(day.stops, place), 0, stop);
  if (day.noRiding && day.stops.length > 1) delete day.noRiding;
  return stop;
}

/** Puts a quest on a day (moving it if it was on another day). */
export function planQuest(trip: Trip, questId: string, dayId: string) {
  const q = trip.quests.find((x) => x.id === questId);
  if (!q) return;
  unplanQuest(trip, questId);
  delete q.skipped;
  q.dayId = dayId;
  addPlaceToDay(trip, dayId, { name: q.name, lat: q.lat, lon: q.lon, kind: 'sight', questId, note: q.desc });
}

/** Takes a quest off the route; it stays in the ideas. */
export function unplanQuest(trip: Trip, questId: string) {
  for (const d of trip.days) d.stops = d.stops.filter((s) => s.questId !== questId);
}

export function skipQuest(trip: Trip, questId: string) {
  const q = trip.quests.find((x) => x.id === questId);
  if (!q) return;
  unplanQuest(trip, questId);
  q.skipped = true;
}

export function restoreQuest(trip: Trip, questId: string) {
  const q = trip.quests.find((x) => x.id === questId);
  if (q) delete q.skipped;
}

/** Saves a place as an idea (side quest not on any day). Returns its id. */
export function addIdea(
  trip: Trip,
  place: { name: string; lat: number; lon: number; dayId?: string; desc?: Text; wiki?: string; tag?: Quest['tag'] },
  me?: string | null,
): string {
  const id = uid('q');
  trip.quests.push({
    id,
    kind: 'side',
    name: place.name,
    lat: place.lat,
    lon: place.lon,
    votes: me ? [me] : [],
    ...(place.dayId ? { dayId: place.dayId } : {}),
    ...(place.desc ? { desc: place.desc } : {}),
    ...(place.wiki ? { wiki: place.wiki } : {}),
    ...(place.tag ? { tag: place.tag } : {}),
  });
  return id;
}

/** The day of a plan whose stops come closest to a point (only days in Scotland), with the distance in km. */
export function nearestDay(trip: Trip, variant: Variant, p: { lat: number; lon: number }): { day: Day; km: number } | null {
  let best: { day: Day; km: number } | null = null;
  for (const d of planDays(trip, variant)) {
    for (const s of d.stops) {
      if (!inScotlandArea(s)) continue;
      const km = haversineKm(s, p);
      if (!best || km < best.km) best = { day: d, km };
    }
  }
  return best;
}

/** Rough box around Scotland and the north of England, to leave Stuttgart and the ferry ports out of place searches. */
export function inScotlandArea(p: { lat: number; lon: number }): boolean {
  return p.lat > 54.6 && p.lat < 61 && p.lon > -8.8 && p.lon < -0.6;
}

/** The border with England, west to east (lon, lat); Scotland lies north of it. */
const BORDER: [number, number][] = [
  [-3.6, 54.95],
  [-3.06, 55.0],
  [-2.86, 55.08],
  [-2.48, 55.35],
  [-2.2, 55.6],
  [-2.03, 55.81],
];

/** Roughly Scotland itself: north of the English border, without Ireland and the Isle of Man. For place searches. */
export function inScotland(p: { lat: number; lon: number }): boolean {
  if (!inScotlandArea(p)) return false;
  if ((p.lon < -5.3 && p.lat < 55.25) || (p.lon < -6.2 && p.lat < 55.5)) return false;
  if (p.lon >= BORDER[BORDER.length - 1][0]) return p.lat > BORDER[BORDER.length - 1][1];
  if (p.lon < BORDER[0][0]) return true;
  for (let i = 1; i < BORDER.length; i++) {
    const [x0, y0] = BORDER[i - 1];
    const [x1, y1] = BORDER[i];
    if (p.lon <= x1) return p.lat > y0 + ((p.lon - x0) / (x1 - x0)) * (y1 - y0);
  }
  return true;
}

/**
 * Removes a stop from a day. Sights are never lost: a sight that is not a quest yet becomes an idea.
 * Returns what happened, for the undo message.
 */
export function removeStop(trip: Trip, dayId: string, stopId: string): 'idea' | 'removed' | null {
  const day = trip.days.find((d) => d.id === dayId);
  const i = day?.stops.findIndex((s) => s.id === stopId) ?? -1;
  if (!day || i < 0) return null;
  const [s] = day.stops.splice(i, 1);
  if (s.questId) return 'idea';
  if (s.kind === 'sight') {
    addIdea(trip, { name: typeof s.name === 'string' ? s.name : s.name.en, lat: s.lat, lon: s.lon, dayId, desc: s.note });
    return 'idea';
  }
  return 'removed';
}

export function moveStop(trip: Trip, dayId: string, from: number, to: number) {
  const day = trip.days.find((d) => d.id === dayId);
  if (!day || to < 0 || to >= day.stops.length || from === to) return;
  const [s] = day.stops.splice(from, 1);
  day.stops.splice(to, 0, s);
}

/** Inserts a free day after the given one, starting and ending where that day ended. Later days move one date on. */
export function addDayAfter(trip: Trip, dayId: string, title: Text): string | null {
  const i = trip.days.findIndex((d) => d.id === dayId);
  if (i < 0) return null;
  const ref = trip.days[i];
  const last = ref.stops[ref.stops.length - 1];
  const base = last ? { name: last.name, lat: last.lat, lon: last.lon } : null;
  const id = uid('d');
  const day: Day = {
    id,
    chapterId: ref.chapterId,
    ...(ref.variant ? { variant: ref.variant } : {}),
    title,
    ...(ref.sleep ? { sleep: ref.sleep } : {}),
    noRiding: true,
    stops: base
      ? [
          { id: uid('s'), ...base, kind: 'base' },
          { id: uid('s'), ...base, kind: 'base' },
        ]
      : [],
  };
  trip.days.splice(i + 1, 0, day);
  return id;
}

/** Deletes a day; its quests go back to the ideas. Later days move one date back. */
export function deleteDay(trip: Trip, dayId: string) {
  trip.days = trip.days.filter((d) => d.id !== dayId);
}

/* ---------- progress ---------- */

/**
 * How ready the trip is, 0..1: the agreed dates, every non-optional booking (booked 1, deposit 0.6) and every poll
 * (decided 1, otherwise half the share of riders who voted) count equally.
 */
export function readiness(trip: Trip): number {
  const parts: number[] = [trip.datesFixed ? 1 : 0];
  for (const b of trip.bookings) {
    if (b.status === 'optional') continue;
    parts.push(b.status === 'booked' ? 1 : b.status === 'deposit' ? 0.6 : 0);
  }
  const n = trip.riders.length || 1;
  for (const p of trip.polls) {
    if (pollDecided(p, n)) parts.push(1);
    else {
      const voters = new Set(p.options.flatMap((o) => o.votes));
      parts.push(0.5 * Math.min(1, voters.size / n));
    }
  }
  if (!parts.length) return 0;
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

/** Days until an ISO date (local midnight), negative when past. */
export function daysUntil(iso: string, now = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/* ---------- riding limit ---------- */

export const DEFAULT_MAX_KM = 270;

/** The crew's riding limit per day in km; 0 means no warnings. */
export const kmLimit = (trip: Trip): number => trip.maxKm ?? DEFAULT_MAX_KM;

/** Riding more than the limit (with a little slack for rounding). */
export function isOverLimit(trip: Trip, km: number | undefined): boolean {
  const limit = kmLimit(trip);
  return limit > 0 && km !== undefined && km > limit + 0.5;
}

/** How many days of about equal length bring a day under the limit. */
export function partsNeeded(trip: Trip, km: number): number {
  const limit = kmLimit(trip);
  return limit > 0 ? Math.max(1, Math.ceil(km / limit)) : 1;
}

type LonLat = [number, number];

/** Index of the line point nearest to p, searching from `from` on. */
function nearestIndex(line: LonLat[], p: { lat: number; lon: number }, from: number): number {
  let best = from;
  let bestD = Infinity;
  for (let k = from; k < line.length; k++) {
    const d = (line[k][0] - p.lon) ** 2 * Math.cos((p.lat * Math.PI) / 180) ** 2 + (line[k][1] - p.lat) ** 2;
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}

export interface NightStop {
  /** The night at the end of one part and the start of the next */
  endId: string;
  startId: string;
  dayId: string;
  nextDayId: string;
  lat: number;
  lon: number;
}

export interface SplitResult {
  /** All parts in order; the last one is the original day */
  dayIds: string[];
  /** Nights placed between two stops (named later by a reverse lookup) */
  newNights: NightStop[];
  /** Places of all nights on the way, in order */
  nightNames: Text[];
}

const partTitle = (base: Text, n: number, of: number): Text =>
  typeof base === 'string' ? `${base} · ${n}/${of}` : { en: `${base.en} · ${n}/${of}`, de: `${base.de} · ${n}/${of}` };

/**
 * Splits a long riding day into `parts` days of about the same distance, with nights on the way.
 * A night goes to an existing stop when one is close to the right place, otherwise onto the road between
 * two stops (`line` is the day's route, [lon, lat], so the night lands on the road itself).
 * The new days come before the day, which keeps its id, its last part, its bed and its bookings; a ferry
 * booking moves with a ferry crossing that ends up in an earlier part. On the first day of the trip the start
 * date moves earlier, so the ferry keeps its date; otherwise the later days move on.
 */
export function splitDay(trip: Trip, dayId: string, parts: number, night: Text, line?: LonLat[]): SplitResult | null {
  const day = trip.days.find((d) => d.id === dayId);
  if (!day || day.noRiding || day.stops.length < 2 || parts < 2) return null;
  const stops = day.stops;
  const n = stops.length;

  // Distance along the route to each stop; ferry crossings count as no riding.
  const useLine = !!line && line.length >= 2;
  const lc: number[] = [0];
  if (useLine) for (let k = 1; k < line!.length; k++) lc.push(lc[k - 1] + haversineKm({ lon: line![k - 1][0], lat: line![k - 1][1] }, { lon: line![k][0], lat: line![k][1] }));
  const idx: number[] = [];
  const cum: number[] = [0];
  stops.forEach((s, i) => {
    idx.push(useLine ? nearestIndex(line!, s, i ? idx[i - 1] : 0) : 0);
    if (i === 0) return;
    const prev = stops[i - 1];
    const leg = prev.ferryToNext ? 0 : useLine ? Math.max(0, lc[idx[i]] - lc[idx[i - 1]]) : haversineKm(prev, s);
    cum.push(cum[i - 1] + leg);
  });
  const total = cum[n - 1];
  if (total <= 0) return null;

  // Where each part ends: at an existing stop, or on the road between stop j and j + 1.
  type Cut = { at: number } | { leg: number; lat: number; lon: number };
  const cuts: Cut[] = [];
  const seg = total / parts;
  let lastPos = 0;
  let lastStop = 0;
  for (let k = 1; k < parts; k++) {
    const target = k * seg;
    let best = -1;
    for (let j = lastStop + 1; j < n - 1; j++) if (cum[j] > lastPos && (best < 0 || Math.abs(cum[j] - target) < Math.abs(cum[best] - target))) best = j;
    if (best >= 0 && Math.abs(cum[best] - target) <= 0.2 * seg) {
      cuts.push({ at: best });
      lastPos = cum[best];
      lastStop = best;
      continue;
    }
    let j = lastStop;
    while (j < n - 1 && !(cum[j] < target && target <= cum[j + 1] && !stops[j].ferryToNext)) j++;
    if (j >= n - 1) continue;
    let p: { lat: number; lon: number };
    if (useLine) {
      const want = lc[idx[j]] + (target - cum[j]);
      let m = idx[j];
      while (m < idx[j + 1] - 1 && lc[m + 1] < want) m++;
      const span = lc[m + 1] - lc[m] || 1;
      const f = Math.min(1, Math.max(0, (want - lc[m]) / span));
      const a = line![m];
      const b = line![Math.min(m + 1, line!.length - 1)];
      p = { lon: a[0] + (b[0] - a[0]) * f, lat: a[1] + (b[1] - a[1]) * f };
    } else {
      const f = (target - cum[j]) / (cum[j + 1] - cum[j]);
      p = { lat: stops[j].lat + (stops[j + 1].lat - stops[j].lat) * f, lon: stops[j].lon + (stops[j + 1].lon - stops[j].lon) * f };
    }
    cuts.push({ leg: j, lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5) });
    lastPos = target;
    lastStop = j;
  }
  if (!cuts.length) return null;
  const count = cuts.length + 1;

  // The stops of each part.
  const partStops: Stop[][] = [];
  const nightsAt: { end: Stop; start: Stop; made: boolean }[] = [];
  let cur: Stop[] = [];
  let i = 0;
  for (const c of cuts) {
    if ('at' in c) {
      for (; i <= c.at; i++) cur.push(stops[i]);
      const s = stops[c.at];
      const end = { ...s };
      delete end.ferryToNext;
      cur[cur.length - 1] = end;
      const start: Stop = { id: uid('s'), name: s.name, lat: s.lat, lon: s.lon, kind: 'base', ...(s.ferryToNext ? { ferryToNext: true } : {}) };
      partStops.push(cur);
      nightsAt.push({ end, start, made: false });
      cur = [start];
      i = c.at + 1;
    } else {
      for (; i <= c.leg; i++) cur.push(stops[i]);
      const end: Stop = { id: uid('s'), name: night, lat: c.lat, lon: c.lon, kind: 'base' };
      const start: Stop = { id: uid('s'), name: night, lat: c.lat, lon: c.lon, kind: 'base' };
      cur.push(end);
      partStops.push(cur);
      nightsAt.push({ end, start, made: true });
      cur = [start];
    }
  }
  for (; i < n; i++) cur.push(stops[i]);
  partStops.push(cur);

  const ids = partStops.slice(0, -1).map(() => uid('d'));
  const newDays: Day[] = partStops.slice(0, -1).map((ps, p) => ({
    id: ids[p],
    chapterId: day.chapterId,
    ...(day.variant ? { variant: day.variant } : {}),
    title: partTitle(day.title, p + 1, count),
    sleep: nightsAt[p].end.name,
    stops: ps,
  }));
  const dayIds = [...ids, day.id];

  // A ferry crossing in an earlier part takes its booking along.
  const ferryPart = partStops.findIndex((ps) => ps.slice(0, -1).some((s) => s.ferryToNext));
  if (ferryPart >= 0 && ferryPart < count - 1)
    for (const b of trip.bookings) if (b.type === 'ferry' && b.dayIds?.includes(day.id)) b.dayIds = b.dayIds.map((x) => (x === day.id ? ids[ferryPart] : x));

  const first = sharedDays(trip)[0]?.id === day.id;
  day.title = partTitle(day.title, count, count);
  day.stops = partStops[count - 1];
  trip.days.splice(trip.days.indexOf(day), 0, ...newDays);
  if (first) trip.startDate = addDaysIso(trip.startDate, -(count - 1));

  return {
    dayIds,
    newNights: nightsAt.flatMap((x, p) => (x.made ? [{ endId: x.end.id, startId: x.start.id, dayId: dayIds[p], nextDayId: dayIds[p + 1], lat: x.end.lat, lon: x.end.lon }] : [])),
    nightNames: nightsAt.map((x) => x.end.name),
  };
}

/** Gives a night placed on the road the name of the nearest town, unless someone renamed it already. */
export function nameNight(trip: Trip, night: NightStop, oldName: Text, name: Text) {
  const same = (a: Text | undefined) => JSON.stringify(a) === JSON.stringify(oldName);
  const d = trip.days.find((x) => x.id === night.dayId);
  const next = trip.days.find((x) => x.id === night.nextDayId);
  const end = d?.stops.find((s) => s.id === night.endId);
  const start = next?.stops.find((s) => s.id === night.startId);
  if (end && same(end.name)) end.name = name;
  if (start && same(start.name)) start.name = name;
  if (d && same(d.sleep)) d.sleep = name;
}

/* ---------- main and side quests, map categories ---------- */

/** Makes a place a main quest (everyone is in) or a side quest (the crew votes). Its day stays as it is. */
export function setQuestKind(trip: Trip, questId: string, kind: Quest['kind']) {
  const q = trip.quests.find((x) => x.id === questId);
  if (q) q.kind = kind;
}

export type MapCategory = 'main' | 'side' | 'idea' | 'skipped';

/**
 * How a place shows on the map of one plan: main quest, side quest on a day, idea, or skipped.
 * Null for places on a day of the other way home (they are not part of this plan).
 */
export function mapCategory(trip: Trip, q: Quest, planDayIds: Set<string>): MapCategory | null {
  const d = questDay(trip, q.id);
  if (d && !planDayIds.has(d.id)) return null;
  if (!d && q.skipped) return 'skipped';
  if (q.kind === 'main') return 'main';
  return d ? 'side' : 'idea';
}
