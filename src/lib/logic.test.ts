import { describe, expect, it } from 'vitest';
import type { Day, Expense, Trip } from '../types';
import { createSeed } from '../data/seed';
import { MORE_IDEA_IDS, PACK_CATS, V3_CHALLENGE_COUNT, V3_PACK_COUNT, V4_NOTE_UPDATES } from '../data/extras';
import { TRAVEL_GROUPS, TRAVEL_MUSTS, TRAVEL_SOURCES } from '../data/travel';
import { FACTS } from '../data/facts';
import { balances, bookingTotals, settleUp, spentEur, toEur } from './money';
import {
  mapCategory,
  setQuestKind,
  activePacking,
  addChapterDay,
  campingOn,
  isOverLimit,
  kmLimit,
  nameNight,
  partsNeeded,
  splitDay,
  addDayAfter,
  addIdea,
  bookingDates,
  challengesNear,
  chapterDays,
  daysBetween,
  endDate,
  ferryHomeDay,
  leaderboard,
  nearestDay,
  packProgress,
  removeChapterDay,
  setEndDate,
  addPlaceToDay,
  bestInsertIndex,
  dayDates,
  dayNumber,
  daysUntil,
  deleteDay,
  distanceToLineKm,
  favouriteThreshold,
  leadingVariant,
  moveStop,
  planDays,
  planQuest,
  pollDecided,
  pollLeader,
  questDay,
  questState,
  readiness,
  removeStop,
  restoreQuest,
  skipQuest,
  unplanQuest,
} from './plan';
import { daySegments, decodePolyline, segmentKey, simplify, haversineKm } from './routing';
import { dayGpx, googleMapsDirections, googleMapsNavigate } from './links';
import routes from '../data/routes.json';
import { isTrip, migrate } from '../store';
import { nightKind, stayOfNight } from './stays';

const trip = (): Trip => createSeed();
const exp = (over: Partial<Expense>): Expense => ({ id: Math.random().toString(36), date: '2027-08-15', what: 'x', amount: 0, currency: 'EUR', paidBy: 'r1', split: [], category: 'other', ...over });

describe('seed plan', () => {
  it('is a valid trip with 8 riders and both return options', () => {
    const t = trip();
    expect(isTrip(t)).toBe(true);
    expect(t.riders).toHaveLength(8);
    const dates = dayDates(t);
    expect(planDays(t, 'A').map((d) => dates[d.id])).toEqual([
      '2027-08-14', '2027-08-15', '2027-08-16', '2027-08-17', '2027-08-18', '2027-08-19', '2027-08-20', '2027-08-21', '2027-08-22', '2027-08-23', '2027-08-24',
    ]);
    expect(planDays(t, 'B')).toHaveLength(12);
    expect(dates[planDays(t, 'B').at(-1)!.id]).toBe('2027-08-25');
  });

  it('starts the ferry out on Saturday 14 August 2027', () => {
    expect(new Date(2027, 7, 14).getDay()).toBe(6);
  });

  it('ships a precomputed route for every road segment of the starting plan', () => {
    const t = trip();
    for (const d of t.days)
      for (const s of daySegments(d))
        if (s.kind === 'road') expect(routes, `${d.id} ${segmentKey(s.stops)}`).toHaveProperty([segmentKey(s.stops)]);
  });

  it('only routes main and side quests that exist', () => {
    const t = trip();
    const ids = new Set(t.quests.map((q) => q.id));
    for (const d of t.days) for (const s of d.stops) if (s.questId) expect(ids.has(s.questId), s.questId).toBe(true);
  });
});

describe('money', () => {
  it('converts pounds to euro', () => {
    expect(toEur(100, 'GBP', 1.17)).toBeCloseTo(117);
    expect(toEur(100, 'EUR', 1.17)).toBe(100);
  });

  it('splits an expense evenly and balances to zero', () => {
    const t = trip();
    t.expenses = [exp({ amount: 80, paidBy: 'r1', split: t.riders.map((r) => r.id) })];
    const b = balances(t);
    expect(b.r1).toBeCloseTo(70);
    expect(b.r2).toBeCloseTo(-10);
    expect(Object.values(b).reduce((a, x) => a + x, 0)).toBeCloseTo(0);
  });

  it('settles up with at most n-1 payments that clear every balance', () => {
    const t = trip();
    const all = t.riders.map((r) => r.id);
    t.expenses = [
      exp({ amount: 1600, currency: 'GBP', paidBy: 'r1', split: all }),
      exp({ amount: 600, currency: 'GBP', paidBy: 'r2', split: all }),
      exp({ amount: 152, currency: 'GBP', paidBy: 'r3', split: ['r3', 'r8'] }),
      exp({ amount: 85.5, currency: 'GBP', paidBy: 'r4', split: all }),
      exp({ amount: 23.4, paidBy: 'r5', split: ['r5', 'r6', 'r7'], category: 'fuel' }),
    ];
    const b = balances(t);
    const pays = settleUp(b);
    expect(pays.length).toBeLessThanOrEqual(all.length - 1);
    const after = { ...b };
    for (const p of pays) {
      after[p.from] += p.amount;
      after[p.to] -= p.amount;
    }
    for (const v of Object.values(after)) expect(Math.abs(v)).toBeLessThan(0.05);
  });

  it('treats a settle-up transfer as a payment, not spending', () => {
    const t = trip();
    t.expenses = [exp({ amount: 80, paidBy: 'r1', split: ['r1', 'r2'] }), exp({ amount: 40, paidBy: 'r2', split: ['r1'], category: 'transfer' })];
    const b = balances(t);
    expect(b.r1).toBeCloseTo(0);
    expect(b.r2).toBeCloseTo(0);
    expect(spentEur(t)).toBe(80);
  });

  it('ignores expenses of riders who no longer exist', () => {
    const t = trip();
    t.expenses = [exp({ amount: 50, paidBy: 'ghost', split: ['r1'] })];
    expect(balances(t).r1).toBe(0);
  });

  it('starts with rough estimates of about €1,036 per rider', () => {
    expect(bookingTotals(trip()).perRider).toBeCloseTo((7085 * 1.17) / 8, 0);
  });

  it('adds up bookings into fixed, open and optional costs', () => {
    const t = trip();
    t.bookings.forEach((b) => delete b.price);
    t.bookings[0].price = 1600;
    t.bookings[0].status = 'booked';
    t.bookings[2].price = 2000;
    t.bookings[2].status = 'open';
    t.bookings[6].price = 600;
    const tot = bookingTotals(t);
    expect(tot.fixed).toBeCloseTo(1872);
    expect(tot.open).toBeCloseTo(2340);
    expect(tot.optional).toBe(600);
    expect(tot.perRider).toBeCloseTo((1872 + 2340) / 8, 1);
  });
});

describe('votes and plan', () => {
  it('picks a leader only without a tie', () => {
    const t = trip();
    const p = t.polls[0];
    expect(pollLeader(p)).toBeNull();
    p.options[0].votes = ['r1', 'r2'];
    p.options[1].votes = ['r3', 'r4'];
    expect(pollLeader(p)).toBeNull();
    p.options[1].votes.push('r5');
    expect(pollLeader(p)?.id).toBe('B');
    expect(leadingVariant(t)).toBe('B');
    expect(pollDecided(p, 8)).toBe(false);
    p.options[1].votes.push('r6', 'r7');
    expect(pollDecided(p, 8)).toBe(true);
  });

  it('makes a place a crew favourite at 5 of 8 riders', () => {
    expect(favouriteThreshold(8)).toBe(5);
    expect(favouriteThreshold(12)).toBe(8);
    expect(favouriteThreshold(1)).toBe(1);
  });

  it('readiness grows with bookings and decisions', () => {
    const t = trip();
    const r0 = readiness(t);
    expect(r0).toBe(0);
    t.bookings[0].status = 'booked';
    const r1 = readiness(t);
    expect(r1).toBeGreaterThan(r0);
    t.polls[0].options[0].votes = ['r1', 'r2', 'r3', 'r4', 'r5'];
    expect(readiness(t)).toBeGreaterThan(r1);
  });

  it('counts days until a date', () => {
    expect(daysUntil('2027-01-29', new Date(2026, 11, 29, 15))).toBe(31);
  });
});

describe('planner', () => {
  const fairy = (t: Trip) => t.quests.find((q) => q.id === 'fairypools')!;

  it('starts with ideas that are on no day, and quests that are on one', () => {
    const t = trip();
    expect(questState(t, fairy(t))).toBe('idea');
    expect(questDay(t, 'glenfinnan')).not.toBeNull();
    expect(t.quests.filter((q) => questState(t, q) === 'idea').length).toBeGreaterThanOrEqual(12);
  });

  it('plans an idea on a day where it makes the smallest detour, and takes it off again', () => {
    const t = trip();
    planQuest(t, 'fairypools', 'd03');
    const day = t.days.find((d) => d.id === 'd03')!;
    const i = day.stops.findIndex((s) => s.questId === 'fairypools');
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(day.stops.length - 1);
    expect(questState(t, fairy(t))).toBe('planned');
    // planning it on another day moves it instead of copying it
    planQuest(t, 'fairypools', 'd04');
    expect(t.days.flatMap((d) => d.stops).filter((s) => s.questId === 'fairypools')).toHaveLength(1);
    unplanQuest(t, 'fairypools');
    expect(questState(t, fairy(t))).toBe('idea');
  });

  it('skips and restores a place, and skipping takes it off the route', () => {
    const t = trip();
    planQuest(t, 'fairypools', 'd03');
    skipQuest(t, 'fairypools');
    expect(questState(t, fairy(t))).toBe('skipped');
    expect(questDay(t, 'fairypools')).toBeNull();
    restoreQuest(t, 'fairypools');
    expect(questState(t, fairy(t))).toBe('idea');
  });

  it('never loses a sight: removing it from a day keeps it as an idea', () => {
    const t = trip();
    const before = t.quests.length;
    const s = addPlaceToDay(t, 'd04', { name: 'Eilean Donan', lat: 57.274, lon: -5.516, kind: 'sight' })!;
    expect(removeStop(t, 'd04', s.id)).toBe('idea');
    expect(t.quests.length).toBe(before + 1);
    expect(questState(t, t.quests.at(-1)!)).toBe('idea');
    const fuel = addPlaceToDay(t, 'd04', { name: 'Fuel', lat: 57.0, lon: -5.0, kind: 'fuel' })!;
    expect(removeStop(t, 'd04', fuel.id)).toBe('removed');
    expect(t.quests.length).toBe(before + 1);
  });

  it('inserts between the closest stops, never first and never inside a ferry crossing', () => {
    const a = { id: 'a', name: 'A', lat: 56, lon: -5, kind: 'base' as const };
    const b = { id: 'b', name: 'B', lat: 56, lon: -4, kind: 'stop' as const };
    const c = { id: 'c', name: 'C', lat: 56, lon: -3, kind: 'base' as const };
    expect(bestInsertIndex([a, b, c], { lat: 56.01, lon: -3.5 })).toBe(2);
    expect(bestInsertIndex([a, b, c], { lat: 56.01, lon: -5.5 })).toBe(1);
    expect(bestInsertIndex([{ ...a, ferryToNext: true }, b, c], { lat: 56.01, lon: -4.5 })).toBe(2);
  });

  it('moves stops within a day', () => {
    const t = trip();
    const day = t.days.find((d) => d.id === 'd03')!;
    const ids = day.stops.map((s) => s.id);
    moveStop(t, 'd03', 1, 2);
    expect(day.stops.map((s) => s.id)).toEqual([ids[0], ids[2], ids[1], ...ids.slice(3)]);
    moveStop(t, 'd03', 0, -1);
    expect(day.stops[0].id).toBe(ids[0]);
  });

  it('inserts and deletes days, and the dates of later days follow', () => {
    const t = trip();
    const lastA = planDays(t, 'A').at(-1)!;
    const id = addDayAfter(t, 'd04', 'Free day')!;
    expect(dayNumber(t, id)).toBe(dayNumber(t, 'd04') + 1);
    expect(dayDates(t)[lastA.id]).toBe('2027-08-25');
    const added = t.days.find((d) => d.id === id)!;
    expect(added.noRiding).toBe(true);
    expect(added.stops[0].lat).toBe(t.days.find((d) => d.id === 'd04')!.stops.at(-1)!.lat);
    // adding a place turns the rest day into a riding day
    addPlaceToDay(t, id, { name: 'Spot', lat: 57.1, lon: -5.1 });
    expect(added.noRiding).toBeUndefined();
    deleteDay(t, id);
    expect(dayDates(t)[lastA.id]).toBe('2027-08-24');
  });

  it('saves a new idea with the vote of whoever added it', () => {
    const t = trip();
    const id = addIdea(t, { name: 'Ben Nevis', lat: 56.797, lon: -5.004 }, 'r3');
    const q = t.quests.find((x) => x.id === id)!;
    expect(q.votes).toEqual(['r3']);
    expect(questState(t, q)).toBe('idea');
  });

  it('measures how far a place is from a route line', () => {
    expect(distanceToLineKm({ lat: 56, lon: -4 }, [[-4, 56]])).toBe(0);
    expect(distanceToLineKm({ lat: 56.1, lon: -4 }, [[-5, 56], [-4, 56]])).toBeCloseTo(11.1, 0);
    expect(distanceToLineKm({ lat: 56, lon: -4 }, [])).toBe(Infinity);
  });
});

describe('saved data from version 1', () => {
  it('moves dated days to a start date and adds the new place ideas', () => {
    const v2 = trip();
    const dates = dayDates(v2);
    const v1 = JSON.parse(JSON.stringify({ ...v2, version: 1, startDate: undefined, days: [...v2.days].reverse().map((d) => ({ ...d, date: dates[d.id] })), quests: v2.quests.filter((q) => q.id !== 'fairypools') }));
    const m = migrate(v1)!;
    expect(isTrip(m)).toBe(true);
    expect(m.startDate).toBe('2027-08-14');
    expect(planDays(m, 'A').map((d) => d.id)).toEqual(planDays(v2, 'A').map((d) => d.id));
    expect(planDays(m, 'B').map((d) => d.id)).toEqual(planDays(v2, 'B').map((d) => d.id));
    expect(m.days.some((d) => 'date' in d)).toBe(false);
    expect(m.quests.some((q) => q.id === 'fairypools')).toBe(true);
  });

  it('refuses things that are not a trip', () => {
    expect(migrate({ hello: 1 })).toBeNull();
    expect(migrate(null)).toBeNull();
  });
});

describe('routing helpers', () => {
  const day = (): Day => trip().days.find((d) => d.id === 'd03')!;

  it('splits a day at the Mallaig ferry', () => {
    const segs = daySegments(day());
    expect(segs.map((s) => s.kind)).toEqual(['road', 'ferry', 'road']);
    expect(segs[0].stops.at(-1)!.lat).toBeCloseTo(57.0047);
    expect(segs[2].stops[0].lat).toBeCloseTo(57.0649);
  });

  it('draws no route on a rest day', () => {
    expect(daySegments(trip().days.find((d) => d.id === 'd07')!)).toEqual([]);
  });

  it('decodes polyline6', () => {
    // Two points: (38.5, -120.2) and (40.7, -120.95), Google's example scaled to precision 6.
    const pts = decodePolyline('_izlhA~rlgdF_{geC~ywl@', 6);
    expect(pts[0][0]).toBeCloseTo(-120.2);
    expect(pts[0][1]).toBeCloseTo(38.5);
    expect(pts[1][0]).toBeCloseTo(-120.95);
    expect(pts[1][1]).toBeCloseTo(40.7);
  });

  it('simplifies a straight line to its ends', () => {
    const line: [number, number][] = Array.from({ length: 50 }, (_, i) => [i * 0.01, i * 0.01]);
    expect(simplify(line, 0.0001)).toEqual([line[0], line[49]]);
  });

  it('measures Stuttgart to Fort William at about 1,200 km in a straight line', () => {
    expect(haversineKm({ lat: 48.7758, lon: 9.1829 }, { lat: 56.8198, lon: -5.1047 })).toBeGreaterThan(1150);
  });
});

describe('links and GPX', () => {
  it('builds a Google Maps directions link without any key', () => {
    const d = day3();
    const url = new URL(googleMapsDirections(d.stops));
    expect(url.hostname).toBe('www.google.com');
    expect(url.searchParams.get('api')).toBe('1');
    expect(url.searchParams.get('origin')).toBe('56.819800,-5.104700');
    expect(url.searchParams.get('destination')).toBe('56.819800,-5.104700');
    expect(url.searchParams.get('waypoints')!.split('|')).toHaveLength(7);
    expect(url.searchParams.has('key')).toBe(false);
  });

  it('keeps Google Maps at 9 waypoints or fewer', () => {
    const stops = Array.from({ length: 15 }, (_, i) => ({ lat: 56 + i * 0.05, lon: -5 }));
    expect(new URL(googleMapsDirections(stops)).searchParams.get('waypoints')!.split('|')).toHaveLength(9);
  });

  it('builds a navigate-here link', () => {
    expect(googleMapsNavigate({ lat: 57.0047, lon: -5.8296 })).toContain('destination=57.004700%2C-5.829600');
  });

  it('writes GPX with waypoints, a route and a track, escaping names', () => {
    const d = day3();
    d.stops[1].name = 'Fish & Chips <best>';
    const gpx = dayGpx(d, 'Day 3', (s) => (typeof s.name === 'string' ? s.name : s.name.en), [[[-5.1, 56.8], [-5.4, 56.9]]]);
    expect(gpx).toContain('<gpx version="1.1"');
    expect(gpx.match(/<wpt /g)).toHaveLength(d.stops.length);
    expect(gpx.match(/<rtept /g)).toHaveLength(d.stops.length);
    expect(gpx).toContain('<trkpt lat="56.8" lon="-5.1"/>');
    expect(gpx).toContain('Fish &amp; Chips &lt;best&gt;');
  });
});

function day3(): Day {
  return createSeed().days.find((d) => d.id === 'd03')!;
}


describe('dates and trip length', () => {
  it('knows the end of each way home and the day the ferry home leaves', () => {
    const t = trip();
    expect(endDate(t, 'A')).toBe('2027-08-24');
    expect(endDate(t, 'B')).toBe('2027-08-25');
    expect(dayDates(t)[ferryHomeDay(t, 'A')!.id]).toBe('2027-08-22');
    expect(dayDates(t)[ferryHomeDay(t, 'B')!.id]).toBe('2027-08-24');
    expect(daysBetween('2027-08-14', '2027-09-02')).toBe(19);
  });

  it('moves everything with a new start date', () => {
    const t = trip();
    t.startDate = '2027-08-13';
    expect(endDate(t, 'A')).toBe('2027-08-23');
    expect(bookingDates(t, t.bookings.find((b) => b.id === 'b1')!)[0].date).toBe('2027-08-13');
  });

  it('adds a free day at the end of a stay and removes the emptiest day again', () => {
    const t = trip();
    const id = addChapterDay(t, 'c2', 'A', 'Free day')!;
    expect(chapterDays(t, 'c2', 'A').map((d) => d.id)).toEqual(['d03', 'd04', 'd05', id]);
    const added = t.days.find((d) => d.id === id)!;
    expect(added.noRiding).toBe(true);
    expect(added.variant).toBeUndefined();
    expect(endDate(t, 'B')).toBe('2027-08-26');
    expect(removeChapterDay(t, 'c2', 'A')!.id).toBe(id);
    // Next the free day d05 goes, never Skye or Loch Ness (main quests).
    expect(removeChapterDay(t, 'c2', 'A')!.id).toBe('d05');
    expect(removeChapterDay(t, 'c2', 'A')!.id).toBe('d04');
    expect(removeChapterDay(t, 'c2', 'A')).toBeNull();
    expect(chapterDays(t, 'c2', 'A').map((d) => d.id)).toEqual(['d03']);
  });

  it('changes the end date at the last base, leaving the other way home alone where it can', () => {
    const t = trip();
    expect(setEndDate(t, 'B', '2027-08-24', 'Free day')).toBe(-1);
    expect(endDate(t, 'B')).toBe('2027-08-24');
    expect(endDate(t, 'A')).toBe('2027-08-24');
    expect(t.days.some((d) => d.id === 'd09b' || d.id === 'd10b')).toBe(true);
    expect(setEndDate(t, 'A', '2027-08-26', 'Free day')).toBe(2);
    expect(endDate(t, 'A')).toBe('2027-08-26');
    expect(chapterDays(t, 'c3', 'A')).toHaveLength(5);
  });

  it('never removes a day with a ferry or the ride in', () => {
    const t = trip();
    expect(setEndDate(t, 'A', '2027-08-10', 'x')).toBe(-2);
    expect(chapterDays(t, 'c3', 'A').map((d) => d.id)).toEqual(['d06']);
    expect(t.days.some((d) => d.id === 'd09a')).toBe(true);
  });
});

describe('bookings follow the plan', () => {
  const when = (t: Trip, id: string) => bookingDates(t, t.bookings.find((b) => b.id === id)!);

  it('counts the nights at each base from the days', () => {
    const t = trip();
    expect(t.bookings.find((b) => b.id === 'b3')!.dayIds).toEqual(['d02', 'd03', 'd04', 'd05']);
    expect(when(t, 'b3')).toEqual([{ dayId: 'd02', date: '2027-08-15', nights: 4, until: '2027-08-19' }]);
    expect(when(t, 'b5')).toEqual([
      { dayId: 'd06', date: '2027-08-19', nights: 3, until: '2027-08-22', variant: 'A' },
      { dayId: 'd06', date: '2027-08-19', nights: 5, until: '2027-08-24', variant: 'B' },
    ]);
    expect(when(t, 'b6').map((x) => [x.variant, x.date])).toEqual([
      ['A', '2027-08-22'],
      ['B', '2027-08-24'],
    ]);
  });

  it('updates the nights when a day is added at the base', () => {
    const t = trip();
    addChapterDay(t, 'c2', 'A', 'Free day');
    expect(when(t, 'b3')[0]).toMatchObject({ nights: 5, until: '2027-08-20' });
    expect(when(t, 'b5')[0].date).toBe('2027-08-20');
  });

  it('links every built-in booking and poll to a real day', () => {
    const t = trip();
    const ids = new Set(t.days.map((d) => d.id));
    for (const b of t.bookings) for (const id of b.dayIds ?? []) expect(ids.has(id), b.id).toBe(true);
    for (const p of t.polls) if (p.dayId) expect(ids.has(p.dayId), p.id).toBe(true);
    for (const b of t.bookings) expect(JSON.stringify(b.when ?? '')).not.toMatch(/\d+ Aug|\d+\.8\./);
  });
});

describe('places, challenges and packing', () => {
  it('has photos for the built-in places and unique ids everywhere', () => {
    const t = trip();
    const qids = t.quests.map((q) => q.id);
    expect(new Set(qids).size).toBe(qids.length);
    for (const id of MORE_IDEA_IDS) expect(qids).toContain(id);
    expect(t.quests.filter((q) => q.wiki).length).toBeGreaterThan(40);
    for (const q of t.quests) {
      expect(q.lat, q.id).toBeGreaterThan(54.5);
      expect(q.lat, q.id).toBeLessThan(59);
      expect(q.lon, q.id).toBeLessThan(-2);
      if (q.wiki) expect(q.wiki).toMatch(/^(en|de):\S/);
    }
    const cids = t.challenges.map((c) => c.id);
    expect(new Set(cids).size).toBe(cids.length);
    expect(t.challenges.length).toBeGreaterThan(30);
    const pids = t.packing.map((p) => p.id);
    expect(new Set(pids).size).toBe(pids.length);
    for (const p of t.packing) expect(PACK_CATS).toContain(p.cat);
    expect(FACTS.filter((f) => f.kind === 'useful').length).toBeGreaterThan(8);
  });

  it('suggests the nearest day for a place', () => {
    const t = trip();
    expect(nearestDay(t, 'A', { lat: 57.2496, lon: -6.2581 })!.day.id).toBe('d03');
    expect(nearestDay(t, 'A', { lat: 55.95, lon: -3.19 })!.day.id).toBe('d07');
  });

  it('counts packing per rider: own items minus skipped ones, group kit only for who brings it', () => {
    const t = trip();
    const personal = t.packing.filter((p) => !p.group && p.cat !== 'camping').length;
    expect(packProgress(t, 'r1')).toEqual({ done: 0, total: personal });
    const [a, b] = t.packing.filter((p) => !p.group);
    a.done.push('r1');
    b.skip = ['r1'];
    const g = t.packing.find((p) => p.group)!;
    g.bringer = 'r1';
    g.done.push('r1');
    expect(packProgress(t, 'r1')).toEqual({ done: 2, total: personal });
    expect(packProgress(t, 'r2')).toEqual({ done: 0, total: personal });
    expect(packProgress(t, null)).toEqual({ done: 0, total: 0 });
  });

  it('adds up challenge points for the leaderboard', () => {
    const t = trip();
    t.challenges[0].done = ['r2'];
    t.challenges[1].done = ['r2', 'r3'];
    const board = leaderboard(t);
    expect(board[0]).toEqual({ riderId: 'r2', points: t.challenges[0].points + t.challenges[1].points, count: 2 });
    expect(board[1].riderId).toBe('r3');
    expect(board).toHaveLength(8);
  });

  it('finds challenges near a day', () => {
    const t = trip();
    const d05 = t.days.find((d) => d.id === 'd05')!;
    const names = challengesNear(t, d05).map((c) => (typeof c.name === 'string' ? c.name : c.name.en));
    expect(names).toContain('Summit of Ben Nevis');
    expect(names).not.toContain('Swim in Loch Ness');
  });

  it('saves a Wikipedia find as an idea with its photo reference', () => {
    const t = trip();
    const id = addIdea(t, { name: 'Castle Tioram', lat: 56.7835, lon: -5.8279, wiki: 'en:Castle Tioram', dayId: 'd05' }, 'r4');
    expect(t.quests.find((q) => q.id === id)).toMatchObject({ wiki: 'en:Castle Tioram', votes: ['r4'], dayId: 'd05', kind: 'side' });
  });
});

describe('saved data from version 2', () => {
  function v2(): Record<string, unknown> {
    const t = JSON.parse(JSON.stringify(trip()));
    const oldWhen: Record<string, string> = { b1: 'Sat 14 Aug · 17:30', b3: '15–19 Aug · 4 nights', b6: 'Sun 22 or Tue 24 Aug · 17:00' };
    t.version = 2;
    delete t.packing;
    delete t.challenges;
    for (const c of t.chapters) delete c.stay;
    t.quests = t.quests.filter((q: { id: string }) => !MORE_IDEA_IDS.includes(q.id));
    for (const q of t.quests) {
      delete q.wiki;
      delete q.tag;
    }
    for (const b of t.bookings) {
      delete b.dayIds;
      if (oldWhen[b.id]) b.when = { en: oldWhen[b.id], de: 'alt' };
    }
    t.bookings.find((b: { id: string }) => b.id === 'b2').when = 'our own note';
    const ret = t.polls.find((p: { id: string }) => p.id === 'return');
    ret.question = { en: 'Ferry home: 22 or 24 August?', de: 'alt' };
    ret.options[0].label = { en: 'A · Sun 22 Aug, then Belgium', de: 'alt' };
    ret.options[0].votes = ['r1', 'r2'];
    const free = t.polls.find((p: { id: string }) => p.id === 'freeday');
    delete free.dayId;
    free.question = 'Our own question';
    return t;
  }

  it('links bookings and polls to days, keeps what the crew wrote, and adds the new content', () => {
    const m = migrate(v2())!;
    const seed = trip();
    expect(isTrip(m)).toBe(true);
    expect(m.version).toBe(6);
    expect(m.polls.map((p) => p.id)).toEqual(['return', 'sleep', 'freeday']);
    const b = (id: string) => m.bookings.find((x) => x.id === id)!;
    expect(b('b1').dayIds).toEqual(['d01']);
    expect(b('b1').when).toEqual(seed.bookings[0].when);
    expect(b('b3').when).toBeUndefined();
    expect(b('b2').when).toBe('our own note');
    expect(b('b6').dayIds).toEqual(['d09a', 'd11b']);
    const ret = m.polls.find((p) => p.id === 'return')!;
    expect(ret.question).toEqual(seed.polls[0].question);
    expect(ret.options[0].label).toEqual(seed.polls[0].options[0].label);
    expect(ret.options[0].votes).toEqual(['r1', 'r2']);
    const free = m.polls.find((p) => p.id === 'freeday')!;
    expect(free.question).toBe('Our own question');
    expect(free.dayId).toBe('d05');
    expect(m.quests.find((q) => q.id === 'skye')!.wiki).toBe('en:Isle of Skye');
    for (const id of MORE_IDEA_IDS) expect(m.quests.some((q) => q.id === id), id).toBe(true);
    expect(m.packing.length).toBe(seed.packing.length);
    expect(m.challenges.length).toBe(seed.challenges.length);
    expect(m.chapters.filter((c) => c.stay).map((c) => c.id)).toEqual(['c2', 'c3']);
  });
});

describe('Scotland only', () => {
  it('keeps places in Scotland and leaves out England, Ireland and the Isle of Man', async () => {
    const { inScotland } = await import('./plan');
    const yes = { Edinburgh: [55.9533, -3.1883], Gretna: [55.0, -3.07], 'Carter Bar': [55.355, -2.475], Eyemouth: [55.87, -2.09], Kintyre: [55.31, -5.79], Islay: [55.75, -6.25], Portree: [57.41, -6.19], Wick: [58.44, -3.09], Stranraer: [54.9, -5.03] };
    const no = { Northumberland: [55.25, -2.0], 'Berwick-upon-Tweed': [55.77, -2.0], Carlisle: [54.89, -2.93], Kielder: [55.23, -2.58], Belfast: [54.6, -5.93], 'Giant’s Causeway': [55.24, -6.51], 'Isle of Man': [54.23, -4.55], Newcastle: [54.97, -1.61], Stuttgart: [48.78, 9.18] };
    for (const [name, [lat, lon]] of Object.entries(yes)) expect(inScotland({ lat, lon }), name).toBe(true);
    for (const [name, [lat, lon]] of Object.entries(no)) expect(inScotland({ lat, lon }), name).toBe(false);
  });
});


describe('riding limit and splitting long days', () => {
  const night = { en: 'Night on the way', de: 'Übernachtung unterwegs' };
  const line = (d: Day): [number, number][] => daySegments(d).flatMap((s) => (s.kind === 'road' ? (routes as unknown as Record<string, { coords: [number, number][] }>)[segmentKey(s.stops)].coords : []));

  it('warns above 270 km a day unless the crew changes it, and 0 turns it off', () => {
    const t = trip();
    expect(kmLimit(t)).toBe(270);
    expect(isOverLimit(t, 405)).toBe(true);
    expect(isOverLimit(t, 270.3)).toBe(false);
    expect(partsNeeded(t, 646)).toBe(3);
    expect(partsNeeded(t, 405)).toBe(2);
    t.maxKm = 450;
    expect(isOverLimit(t, 405)).toBe(false);
    t.maxKm = 0;
    expect(isOverLimit(t, 2000)).toBe(false);
  });

  it('splits the ride to the ferry into three days and keeps the ferry date', () => {
    const t = trip();
    const d1 = t.days.find((d) => d.id === 'd01')!;
    const start = { ...d1.stops[0] };
    const r = splitDay(t, 'd01', 3, night, line(d1))!;
    expect(r.dayIds).toHaveLength(3);
    expect(r.dayIds[2]).toBe('d01');
    expect(r.newNights).toHaveLength(2);
    expect(t.startDate).toBe('2027-08-12');
    const dates = dayDates(t);
    expect(r.dayIds.map((id) => dates[id])).toEqual(['2027-08-12', '2027-08-13', '2027-08-14']);
    expect(bookingDates(t, t.bookings.find((b) => b.id === 'b1')!)[0].date).toBe('2027-08-14');
    expect(dates.d02).toBe('2027-08-15');
    const parts = r.dayIds.map((id) => t.days.find((d) => d.id === id)!);
    expect(parts[0].stops[0].name).toEqual(start.name);
    expect(parts[2].stops.at(-1)!.name).toEqual({ en: 'IJmuiden ferry terminal', de: 'Fährterminal IJmuiden' });
    expect(stayOfNight(t, parts[0].id)!.title).toEqual(night);
    expect(stayOfNight(t, parts[0].id)!.status).toBe('open');
    expect(nightKind(t, parts[2])).toBe('ferry');
    expect(parts[0].title).toEqual({ en: 'Stuttgart to the ferry · 1/3', de: expect.stringMatching(/ · 1\/3$/) });
    // Each night is where the previous part ends and the next begins, roughly a third of the way each.
    for (let i = 0; i < 2; i++) {
      expect(parts[i].stops.at(-1)!.lat).toBe(parts[i + 1].stops[0].lat);
      expect(parts[i].stops.at(-1)!.lon).toBe(parts[i + 1].stops[0].lon);
    }
    const a = parts[0].stops.at(-1)!;
    const b = parts[1].stops.at(-1)!;
    const km1 = haversineKm(start, a);
    const km3 = haversineKm(b, parts[2].stops.at(-1)!);
    expect(km1).toBeGreaterThan(120);
    expect(km1).toBeLessThan(240);
    expect(km3).toBeGreaterThan(120);
    expect(km3).toBeLessThan(240);
  });

  it('splits a day with stops at the stop closest to halfway, and later dates move on', () => {
    const t = trip();
    const d3 = t.days.find((d) => d.id === 'd03')!;
    const names = d3.stops.map((s) => (typeof s.name === 'string' ? s.name : s.name.en));
    const r = splitDay(t, 'd03', 2, night, line(d3))!;
    expect(r.newNights).toHaveLength(0);
    const [p1, p2] = r.dayIds.map((id) => t.days.find((d) => d.id === id)!);
    const end = p1.stops.at(-1)!;
    const endName = typeof end.name === 'string' ? end.name : end.name.en;
    expect(names).toContain(endName);
    expect(p2.stops[0].name).toEqual(end.name);
    expect(p2.stops[0].questId).toBeUndefined();
    expect(stayOfNight(t, p1.id)!.title).toEqual(end.name);
    // The Skye ferry is in the first part, and so is its booking.
    expect(p1.stops.some((s) => s.ferryToNext)).toBe(true);
    expect(t.bookings.find((b) => b.id === 'b2')!.dayIds).toEqual([p1.id]);
    expect(t.startDate).toBe('2027-08-14');
    expect(dayDates(t).d04).toBe('2027-08-18');
    // Nothing gets lost: every stop of the day is in one of the parts.
    const after = [...p1.stops, ...p2.stops].map((s) => s.id);
    for (const s of d3.stops) expect(after).toContain(s.id);
  });

  it('names a night after the nearest town, unless the crew renamed it', () => {
    const t = trip();
    const d1 = t.days.find((d) => d.id === 'd01')!;
    const r = splitDay(t, 'd01', 2, night, line(d1))!;
    const [n] = r.newNights;
    nameNight(t, n, night, { en: 'Night near Koblenz', de: 'Übernachtung bei Koblenz' });
    const p1 = t.days.find((d) => d.id === n.dayId)!;
    expect(p1.stops.at(-1)!.name).toEqual({ en: 'Night near Koblenz', de: 'Übernachtung bei Koblenz' });
    const stay = stayOfNight(t, p1.id)!;
    expect(stay.title).toEqual({ en: 'Night near Koblenz', de: 'Übernachtung bei Koblenz' });
    expect(t.days.find((d) => d.id === n.nextDayId)!.stops[0].name).toEqual({ en: 'Night near Koblenz', de: 'Übernachtung bei Koblenz' });
    stay.title = 'Hotel Rhein';
    nameNight(t, n, { en: 'Night near Koblenz', de: 'Übernachtung bei Koblenz' }, 'Somewhere else');
    expect(stay.title).toBe('Hotel Rhein');
  });

  it('leaves rest days and short days alone', () => {
    const t = trip();
    expect(splitDay(t, 'd07', 2, night)).toBeNull();
    expect(splitDay(t, 'd04', 1, night)).toBeNull();
  });
});

describe('where we sleep', () => {
  it('asks where we sleep, and camping kit only counts when camping leads', () => {
    const t = trip();
    const poll = t.polls.find((p) => p.id === 'sleep')!;
    expect(poll.options.map((o) => o.id)).toEqual(['house', 'bnb', 'hostel', 'camping', 'mix']);
    expect(campingOn(t)).toBe(false);
    const camping = t.packing.filter((p) => p.cat === 'camping');
    expect(camping.length).toBeGreaterThan(5);
    expect(activePacking(t).some((p) => p.cat === 'camping')).toBe(false);
    const before = packProgress(t, 'r1').total;
    poll.options.find((o) => o.id === 'mix')!.votes = ['r1', 'r2'];
    expect(campingOn(t)).toBe(true);
    expect(packProgress(t, 'r1').total).toBe(before + camping.filter((p) => !p.group).length);
  });
});

describe('saved data from version 3', () => {
  it('adds the sleep vote, the new packing items and the hikes, and keeps everything else', () => {
    const seed = trip();
    const v3 = JSON.parse(JSON.stringify(seed));
    v3.version = 3;
    v3.polls = v3.polls.filter((p: { id: string }) => p.id !== 'sleep');
    v3.packing = v3.packing.slice(0, V3_PACK_COUNT);
    v3.packing[0].done = ['r3'];
    v3.packing.splice(4, 1);
    v3.challenges = v3.challenges.slice(0, V3_CHALLENGE_COUNT);
    v3.challenges[0].done = ['r5'];
    v3.startDate = '2027-08-07';
    const m = migrate(v3)!;
    expect(isTrip(m)).toBe(true);
    expect(m.version).toBe(6);
    expect(m.polls.map((p) => p.id)).toEqual(['return', 'sleep', 'freeday']);
    expect(m.startDate).toBe('2027-08-07');
    expect(m.packing[0].done).toEqual(['r3']);
    expect(m.packing).toHaveLength(seed.packing.length - 1);
    expect(m.challenges).toHaveLength(seed.challenges.length);
    expect(m.challenges[0].done).toEqual(['r5']);
    expect(m.maxKm).toBeUndefined();
    expect(migrate(m)).toBe(m);
  });
});

describe('main and side quests', () => {
  it('switches a place between main and side quest without moving it', () => {
    const t = trip();
    const idea = t.quests.find((q) => q.kind === 'side' && !questDay(t, q.id))!;
    setQuestKind(t, idea.id, 'main');
    expect(t.quests.find((q) => q.id === idea.id)!.kind).toBe('main');
    expect(questDay(t, idea.id)).toBeNull();
    setQuestKind(t, 'skye', 'side');
    expect(t.quests.find((q) => q.id === 'skye')!.kind).toBe('side');
    expect(questDay(t, 'skye')?.id).toBe('d03');
  });

  it('sorts every place into one map category of the plan', () => {
    const t = trip();
    const ids = new Set(planDays(t, 'A').map((d) => d.id));
    const cat = (id: string) => mapCategory(t, t.quests.find((q) => q.id === id)!, ids);
    expect(cat('skye')).toBe('main');
    const idea = t.quests.find((q) => q.kind === 'side' && !questDay(t, q.id) && !q.skipped)!;
    expect(cat(idea.id)).toBe('idea');
    planQuest(t, idea.id, 'd04');
    expect(cat(idea.id)).toBe('side');
    skipQuest(t, idea.id);
    expect(cat(idea.id)).toBe('skipped');
    // A main quest that is skipped shows as skipped, not as main.
    skipQuest(t, 'lochness');
    expect(cat('lochness')).toBe('skipped');
    // A place on a day of the other way home is not part of this plan.
    const bOnly = planDays(t, 'B').find((d) => !ids.has(d.id))!;
    const other = t.quests.find((q) => q.kind === 'side' && !questDay(t, q.id) && !q.skipped)!;
    planQuest(t, other.id, bOnly.id);
    expect(cat(other.id)).toBeNull();
  });
});

describe('saved data from version 4', () => {
  it('corrects the ETA and green card notes, but keeps notes someone edited', () => {
    const v4 = JSON.parse(JSON.stringify(trip()));
    v4.version = 4;
    const eta = v4.packing.find((p: { id: string }) => p.id === 'pk2');
    const ins = v4.packing.find((p: { id: string }) => p.id === 'pk5');
    eta.note = V4_NOTE_UPDATES[0].old;
    ins.note = 'Ask Jens, he has the folder';
    eta.done = ['r2'];
    const m = migrate(v4)!;
    expect(isTrip(m)).toBe(true);
    expect(m.version).toBe(6);
    const note = (id: string) => m.packing.find((p) => p.id === id)!.note;
    expect(note('pk2')).toEqual(V4_NOTE_UPDATES[0].now);
    expect(note('pk5')).toBe('Ask Jens, he has the folder');
    expect(m.packing.find((p) => p.id === 'pk2')!.done).toEqual(['r2']);
    expect(trip().packing.find((p) => p.id === 'pk2')!.note).toEqual(V4_NOTE_UPDATES[0].now);
    expect(trip().packing.find((p) => p.id === 'pk5')!.note).toEqual(V4_NOTE_UPDATES[1].now);
  });
});

describe('travel info', () => {
  it('has every text in English and German, and only https links', () => {
    const items = [...TRAVEL_MUSTS, ...TRAVEL_GROUPS.flatMap((g) => g.items)];
    expect(TRAVEL_MUSTS.map((m) => m.title[0])).toContain('Passport');
    for (const it of items) {
      for (const pair of [it.title, it.text, ...(it.link ? [it.link.label] : [])]) {
        expect(pair[0].trim().length).toBeGreaterThan(2);
        expect(pair[1].trim().length).toBeGreaterThan(2);
        expect(pair[0]).not.toBe(pair[1].length > 12 ? pair[1] : '');
      }
      if (it.link) expect(it.link.url).toMatch(/^https:\/\//);
    }
    for (const s of TRAVEL_SOURCES) expect(s.url).toMatch(/^https:\/\//);
  });
});
