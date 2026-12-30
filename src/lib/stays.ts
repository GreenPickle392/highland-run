import type { Booking, Currency, Day, StayOption, Stop, Text, Trip, Variant } from '../types';
import { addDaysIso, dayDates, planDays, sharedDays, uid, variantDays } from './plan.ts';
import { haversineKm } from './routing.ts';

/**
 * Where we sleep. A stay is a bed booking: its dayIds are the nights it covers (the night after each of those days).
 * Nights without a stay are open, unless the day ends at the overnight ferry or it is the last day (home).
 */

export type NightKind = 'stay' | 'ferry' | 'home' | 'open';

export interface Night {
  day: Day;
  num: number;
  date: string;
  kind: NightKind;
  stay?: Booking;
}

export const isStay = (b: Booking) => b.type === 'bed';

export function stays(trip: Trip): Booking[] {
  return trip.bookings.filter(isStay);
}

export function stayOfNight(trip: Trip, dayId: string): Booking | undefined {
  return trip.bookings.find((b) => isStay(b) && b.dayIds?.includes(dayId));
}

/** Roughly Great Britain: prices there are in pounds. */
export function inBritain(p: { lat: number; lon: number }): boolean {
  return p.lat > 49.9 && p.lat < 61 && p.lon > -8.2 && p.lon < 1.8;
}

export const currencyAt = (p?: { lat: number; lon: number }): Currency => (!p || inBritain(p) ? 'GBP' : 'EUR');

/**
 * The night is spent on the overnight ferry: the day ends at its terminal, or a ferry booking is for this day and
 * the day ends near the port.
 */
export function endsAtFerry(trip: Pick<Trip, 'crossings' | 'bookings'>, day: Day): boolean {
  const last = day.stops[day.stops.length - 1];
  if (!last) return false;
  const km = Math.min(Infinity, ...trip.crossings.flatMap((c) => [c.from, c.to].map(([lon, lat]) => haversineKm(last, { lat, lon }))));
  if (km <= 6) return true;
  return km <= 40 && trip.bookings.some((b) => b.type === 'ferry' && b.dayIds?.includes(day.id));
}

/** The last day of each way home (and the last day overall when there is no fork): that night is at home. */
function homeDayIds(trip: Pick<Trip, 'days'>): Set<string> {
  const out = new Set<string>();
  const shared = sharedDays(trip as Trip);
  for (const v of ['A', 'B'] as Variant[]) {
    const tail = variantDays(trip as Trip, v);
    const last = tail[tail.length - 1] ?? shared[shared.length - 1];
    if (last) out.add(last.id);
  }
  return out;
}

export function nightKind(trip: Trip, day: Day, home = homeDayIds(trip)): NightKind {
  if (stayOfNight(trip, day.id)) return 'stay';
  if (home.has(day.id)) return 'home';
  if (endsAtFerry(trip, day)) return 'ferry';
  return 'open';
}

/** Every night of one plan, in order. */
export function nights(trip: Trip, variant: Variant): Night[] {
  const dates = dayDates(trip);
  const home = homeDayIds(trip);
  return planDays(trip, variant).map((day, i) => {
    const kind = nightKind(trip, day, home);
    return { day, num: i + 1, date: dates[day.id], kind, ...(kind === 'stay' ? { stay: stayOfNight(trip, day.id) } : {}) };
  });
}

/** A stay's nights in one plan as runs of consecutive nights. */
export function stayRuns(trip: Trip, b: Booking, variant: Variant): { dayId: string; date: string; nights: number; until: string }[] {
  const dates = dayDates(trip);
  const ids = new Set(b.dayIds ?? []);
  const out: { dayId: string; date: string; nights: number; until: string }[] = [];
  let prevIn = false;
  for (const d of planDays(trip, variant)) {
    const inside = ids.has(d.id);
    if (inside && prevIn) {
      const r = out[out.length - 1];
      r.nights++;
      r.until = addDaysIso(r.date, r.nights);
    } else if (inside) out.push({ dayId: d.id, date: dates[d.id], nights: 1, until: addDaysIso(dates[d.id], 1) });
    prevIn = inside;
  }
  return out;
}

/** Where the night after this day is spent: the day's last stop. */
export function nightPlace(day: Day): { name: Text; lat: number; lon: number } | undefined {
  const last = day.stops[day.stops.length - 1];
  return last ? { name: last.name, lat: last.lat, lon: last.lon } : undefined;
}

/* ---------- changes (run inside store.update) ---------- */

/** Puts one night at a stay, or leaves it open (stayId null). A night belongs to one stay only. */
export function setNightStay(trip: Trip, dayId: string, stayId: string | null) {
  for (const b of trip.bookings) if (isStay(b) && b.dayIds?.includes(dayId)) b.dayIds = b.dayIds.filter((x) => x !== dayId);
  if (!stayId) return;
  const b = trip.bookings.find((x) => x.id === stayId);
  if (b) b.dayIds = [...(b.dayIds ?? []), dayId];
  if (b?.address) syncStayStops(trip, b.id);
}

/** A new open stay for these nights. Returns its id. */
export function addStay(trip: Trip, name: Text, dayIds: string[], at?: { lat: number; lon: number }): string {
  const id = uid('st');
  for (const d of dayIds) setNightStay(trip, d, null);
  trip.bookings.push({
    id,
    type: 'bed',
    status: 'open',
    title: name,
    currency: currencyAt(at),
    dayIds: [...dayIds],
    ...(at ? { lat: +at.lat.toFixed(5), lon: +at.lon.toFixed(5) } : {}),
  });
  return id;
}

/** A spot picked in the address search. */
export interface Spot {
  lat: number;
  lon: number;
  address: string;
}

/** Puts a stay (optId empty) or one of its options at an address, or takes the address away (null). */
export function setSpot(trip: Trip, stayId: string, optId: string | null, at: Spot | null) {
  const b = trip.bookings.find((x) => x.id === stayId);
  const o = optId ? b?.options?.find((x) => x.id === optId) : b;
  if (!o) return;
  if (at) {
    o.lat = +at.lat.toFixed(5);
    o.lon = +at.lon.toFixed(5);
    o.address = at.address;
  } else {
    delete o.lat;
    delete o.lon;
    delete o.address;
  }
  // The stay itself moved: its days start and end at the new address.
  if (!optId && at) syncStayStops(trip, stayId);
}

/**
 * A stay with an address: the stops where its nights end and where the next days start (the base stops) sit at that
 * address and carry the stay's name, so the routes and times start and end there.
 */
export function syncStayStops(trip: Trip, stayId: string) {
  const b = trip.bookings.find((x) => x.id === stayId);
  if (!b || b.lat === undefined || b.lon === undefined || !b.dayIds?.length) return;
  const ids = new Set(b.dayIds);
  const move = (s: Stop | undefined) => {
    if (!s || s.kind !== 'base') return;
    s.lat = b.lat!;
    s.lon = b.lon!;
    s.name = b.title;
  };
  for (const v of ['A', 'B'] as Variant[]) {
    const days = planDays(trip, v);
    days.forEach((d, i) => {
      if (!ids.has(d.id)) return;
      move(d.stops[d.stops.length - 1]);
      move(days[i + 1]?.stops[0]);
    });
  }
}

/** All stays someone gave an address: their base stops follow it (also for plans saved before this rule). */
export function syncAllStayStops(trip: Trip): Trip {
  for (const b of trip.bookings) if (isStay(b) && b.address) syncStayStops(trip, b.id);
  return trip;
}

/** The days that start at a stay: the day after each of its nights in this plan. */
export function daysFromStay(trip: Trip, b: Booking, variant: Variant): Day[] {
  const days = planDays(trip, variant);
  const ids = new Set(b.dayIds ?? []);
  return days.filter((_, i) => i > 0 && ids.has(days[i - 1].id));
}

/** What the crew wants to see on these days: the stops, without starts, bases, ferries and fuel stops (each place once). */
export function sightsOf(days: Day[]): Stop[] {
  const seen = new Set<string>();
  const out: Stop[] = [];
  for (const d of days)
    for (const s of d.stops) {
      if (s.kind === 'start' || s.kind === 'base' || s.kind === 'ferry' || s.kind === 'fuel') continue;
      const k = posKey(s);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(s);
    }
  return out;
}

export function deleteStay(trip: Trip, stayId: string) {
  trip.bookings = trip.bookings.filter((b) => b.id !== stayId);
  for (const e of trip.expenses) if (e.bookingId === stayId) delete e.bookingId;
}

export function addOption(trip: Trip, stayId: string, opt: Omit<StayOption, 'id' | 'votes'>, me?: string | null): string | null {
  const b = trip.bookings.find((x) => x.id === stayId);
  if (!b) return null;
  const id = uid('o');
  // The first place someone suggests gets their vote; more suggestions leave the vote where it is (one per rider).
  const voted = !!me && (b.options ?? []).some((o) => o.votes.includes(me));
  (b.options ??= []).push({ id, ...opt, votes: me && !voted ? [me] : [] });
  return id;
}

export function removeOption(trip: Trip, stayId: string, optId: string) {
  const b = trip.bookings.find((x) => x.id === stayId);
  if (b?.options) b.options = b.options.filter((o) => o.id !== optId);
}

/** One vote per rider and stay: voting for an option takes the vote away from the others. */
export function voteOption(trip: Trip, stayId: string, optId: string, me: string) {
  const b = trip.bookings.find((x) => x.id === stayId);
  if (!b?.options) return;
  const had = b.options.find((o) => o.id === optId)?.votes.includes(me);
  for (const o of b.options) o.votes = o.votes.filter((v) => v !== me);
  if (!had) b.options.find((o) => o.id === optId)?.votes.push(me);
}

/** The option with the most votes (none on a tie or without votes). */
export function leadingOption(b: Booking): StayOption | undefined {
  const sorted = [...(b.options ?? [])].sort((x, y) => y.votes.length - x.votes.length);
  return sorted[0] && sorted[0].votes.length > 0 && sorted[0].votes.length !== sorted[1]?.votes.length ? sorted[0] : undefined;
}

/** Someone booked one of the options: the stay takes its name, link and price. */
export function bookOption(trip: Trip, stayId: string, optId: string, me: string | null) {
  const b = trip.bookings.find((x) => x.id === stayId);
  const o = b?.options?.find((x) => x.id === optId);
  if (!b || !o) return;
  b.title = o.name;
  if (o.link) b.link = o.link;
  if (o.price) {
    b.price = o.price;
    b.currency = o.currency;
    delete b.estimate;
  }
  if (o.note) b.note = o.note;
  if (o.lat !== undefined && o.lon !== undefined) {
    b.lat = o.lat;
    b.lon = o.lon;
    b.address = o.address ?? o.name;
  }
  b.status = 'booked';
  if (me) b.bookedBy = me;
  if (b.address) syncStayStops(trip, b.id);
}

/* ---------- format 5 → 6 ---------- */

type DayV5 = Day & { sleep?: Text };
export type TripV5 = Omit<Trip, 'version' | 'days'> & { version: 5; days: DayV5[] };

const textKey = (x?: Text) => (typeof x === 'string' ? x : (x?.en ?? '')).trim().toLowerCase();
const posKey = (p: { lat: number; lon: number }) => p.lat.toFixed(4) + ',' + p.lon.toFixed(4);

/**
 * Version 6: the free "sleep" text of each day becomes a stay. Nights with the same text form one stay; a bed booking
 * that started on one of those nights becomes that stay (keeping its price, status and number). Nights on the ferry
 * and at home need no stay. Ids come from the data, so every browser converts a plan the same way.
 * Times that were only the original example times are cleared, so the plan works them out (first stops and ferries
 * keep theirs); times someone typed stay.
 */
export function toV6(old: TripV5, seedDays: DayV5[] = []): Trip {
  const t = structuredClone(old) as unknown as Trip & { days: DayV5[] };
  const home = homeDayIds(t);

  // Nights grouped by their sleep text, in plan order.
  const groups: { key: string; name: Text; dayIds: string[] }[] = [];
  for (const d of [...sharedDays(t), ...variantDays(t, 'A'), ...variantDays(t, 'B')]) {
    const sleep = (d as DayV5).sleep;
    const k = textKey(sleep);
    if (!k || home.has(d.id) || endsAtFerry(t, d)) continue;
    const g = groups.find((x) => x.key === k);
    if (g) g.dayIds.push(d.id);
    else groups.push({ key: k, name: sleep!, dayIds: [d.id] });
  }
  const placeOf = (dayId: string) => {
    const d = t.days.find((x) => x.id === dayId);
    return d && nightPlace(d);
  };

  const claimed = new Set<string>();
  const taken = new Set<string>();
  for (const b of t.bookings) {
    if (!isStay(b)) continue;
    const g = groups.find((x) => !claimed.has(x.key) && x.dayIds.some((id) => b.dayIds?.includes(id)));
    if (g) {
      claimed.add(g.key);
      b.dayIds = [...g.dayIds];
    } else b.dayIds = (b.dayIds ?? []).filter((id) => !taken.has(id) && !groups.some((x) => x.dayIds.includes(id)));
    b.dayIds.forEach((id) => taken.add(id));
    const at = b.dayIds[0] ? placeOf(b.dayIds[0]) : undefined;
    if (at && b.lat === undefined) {
      b.lat = +at.lat.toFixed(5);
      b.lon = +at.lon.toFixed(5);
    }
  }
  for (const g of groups) {
    if (claimed.has(g.key)) continue;
    const at = placeOf(g.dayIds[0]);
    t.bookings.push({
      id: 'st-' + g.dayIds[0],
      type: 'bed',
      status: 'open',
      title: g.name,
      currency: currencyAt(at),
      dayIds: [...g.dayIds],
      ...(at ? { lat: +at.lat.toFixed(5), lon: +at.lon.toFixed(5) } : {}),
    });
  }

  // Example times from the original plan: only the first stop of a day and ferries keep them.
  const seedTimes = new Map<string, Set<string>>();
  for (const d of seedDays) seedTimes.set(d.id, new Set(d.stops.filter((s) => s.time).map((s) => posKey(s) + '@' + s.time)));
  for (const d of t.days) {
    delete d.sleep;
    const known = seedTimes.get(d.id);
    d.stops.forEach((s, i) => {
      if (i > 0 && s.kind !== 'ferry' && s.time && known?.has(posKey(s) + '@' + s.time)) delete s.time;
    });
  }
  return { ...(t as unknown as Trip), version: 6 };
}
