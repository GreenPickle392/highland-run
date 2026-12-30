import { describe, expect, it } from 'vitest';
import type { Trip } from '../types';
import { createSeed, seedDaysV5 } from '../data/seed';
import { isTrip, migrate } from '../store';
import { addChapter, ferryHomeBooked, mergeChapter, moveRunTo, removeChapter, setChapter, sharedRuns, splitChapterAt } from './chapters';
import { addCostKm, addDayAfter, addWayDay, chooseWay, dayDates, deleteDay, insertCostKm, moveDay, moveStopToDay, planDays, planQuest, removeSaveKm, removeWayDay, setDayChapter, setWayLabel, sharedDays, splitWay, variantDays, variantPoll } from './plan';
import { addOption, addStay, bookOption, chapterStayMismatches, daysFromStay, leadingOption, nightKind, nights, setNightKind, setNightStay, setSpot, sightsOf, stayChapter, stayOfNight, stayRuns, syncAllStayStops, toV6, voteOption, type TripV5 } from './stays';
import { fmtTime, legMinutes, parseTime, stopTimes } from './times';

const trip = (): Trip => createSeed();
const ids = (t: Trip, v: 'A' | 'B' = 'A') => planDays(t, v).map((d) => d.id);
const en = (x: unknown) => (typeof x === 'string' ? x : (x as { en: string }).en);

/** The plan as format 5 had it: a sleep text per day, beds linked to their first night, example times everywhere. */
function v5(): TripV5 {
  const t = JSON.parse(JSON.stringify(trip()));
  t.version = 5;
  t.days = JSON.parse(JSON.stringify(seedDaysV5));
  const first: Record<string, string[]> = { b3: ['d02'], b5: ['d06'], b7: ['d10a'] };
  t.bookings = t.bookings.map((b: { id: string; lat?: number; lon?: number }) => {
    const out = { ...b, dayIds: first[b.id] ?? (b as { dayIds?: string[] }).dayIds };
    delete out.lat;
    delete out.lon;
    return out;
  });
  return t;
}

describe('format 6: where we sleep', () => {
  it('turns the sleep texts into stays and keeps the bed bookings', () => {
    const m = migrate(v5())!;
    expect(isTrip(m)).toBe(true);
    expect(m.version).toBe(6);
    expect(m.days.some((d) => 'sleep' in d)).toBe(false);
    const b = (id: string) => m.bookings.find((x) => x.id === id)!;
    expect(b('b3').dayIds).toEqual(['d02', 'd03', 'd04', 'd05']);
    expect(b('b3').price).toBe(2000);
    expect(b('b5').dayIds).toEqual(['d06', 'd07', 'd08', 'd09b', 'd10b']);
    expect(b('b7').dayIds).toEqual(['d10a']);
    expect(b('b3').lat).toBeCloseTo(56.82, 1);
    // Nothing new: every sleep text had its booking, ferry nights and home need none.
    expect(m.bookings.map((x) => x.id)).toEqual(trip().bookings.map((x) => x.id));
    // Every browser converts the same plan the same way.
    expect(JSON.stringify(migrate(v5()))).toBe(JSON.stringify(m));
  });

  it('makes an open stay for a sleep text without a booking, in euro outside Britain', () => {
    const old = v5();
    old.bookings = old.bookings.filter((b) => b.id !== 'b7');
    old.days.find((d) => d.id === 'd09b')!.sleep = 'Melrose B&B';
    const m = migrate(old)!;
    const ghent = m.bookings.find((x) => x.id === 'st-d10a')!;
    expect(ghent).toMatchObject({ type: 'bed', status: 'open', title: 'Ghent', currency: 'EUR', dayIds: ['d10a'] });
    expect(m.bookings.find((x) => x.id === 'st-d09b')).toMatchObject({ title: 'Melrose B&B', currency: 'GBP', dayIds: ['d09b'] });
    expect(m.bookings.find((x) => x.id === 'b5')!.dayIds).toEqual(['d06', 'd07', 'd08', 'd10b']);
  });

  it('treats a night at the ferry as a night on board, whatever the old text said', () => {
    const old = v5();
    old.days.find((d) => d.id === 'd01')!.sleep = 'South Queensferry';
    const m = migrate(old)!;
    expect(stayOfNight(m, 'd01')).toBeUndefined();
    expect(nights(m, 'A')[0].kind).toBe('ferry');
  });

  it('also counts a night on board when the ferry booking is for that day and the day ends near the port', () => {
    const old = v5();
    const d01 = old.days.find((d) => d.id === 'd01')!;
    d01.stops[d01.stops.length - 1] = { ...d01.stops[d01.stops.length - 1], lat: 52.3975, lon: 4.883 }; // Amsterdam, 20 km away
    const m = migrate(old)!;
    expect(nights(m, 'A')[0].kind).toBe('ferry');
    m.bookings.find((b) => b.id === 'b1')!.dayIds = ['d02'];
    expect(nights(m, 'A')[0].kind).toBe('open');
  });

  it('clears only the example times: first stops, ferries and typed times stay', () => {
    const old = v5();
    const d04 = old.days.find((d) => d.id === 'd04')!;
    d04.stops[3].time = '11:40'; // someone changed Urquhart
    const m = migrate(old)!;
    const s = m.days.find((d) => d.id === 'd04')!.stops;
    expect(s[0].time).toBe('09:00');
    expect(s[1].time).toBeUndefined();
    expect(s[3].time).toBe('11:40');
    expect(m.days.find((d) => d.id === 'd03')!.stops.find((x) => x.kind === 'ferry')!.time).toBe('11:30');
  });

  it('lists every night of a plan: ferry, stays and home', () => {
    const t = trip();
    expect(nights(t, 'A').map((n) => (n.kind === 'stay' ? n.stay!.id : n.kind))).toEqual(['ferry', 'b3', 'b3', 'b3', 'b3', 'b5', 'b5', 'b5', 'ferry', 'b7', 'home']);
    expect(nights(t, 'B').map((n) => (n.kind === 'stay' ? n.stay!.id : n.kind)).slice(5)).toEqual(['b5', 'b5', 'b5', 'b5', 'b5', 'ferry', 'home']);
    expect(stayRuns(t, t.bookings.find((b) => b.id === 'b5')!, 'A')).toEqual([{ dayId: 'd06', date: '2027-08-19', nights: 3, until: '2027-08-22' }]);
  });

  it('moves a night between stays and makes new ones', () => {
    const t = trip();
    setNightStay(t, 'd05', 'b5');
    expect(stayOfNight(t, 'd05')!.id).toBe('b5');
    expect(t.bookings.find((b) => b.id === 'b3')!.dayIds).toEqual(['d02', 'd03', 'd04']);
    setNightStay(t, 'd05', null);
    expect(nights(t, 'A')[4].kind).toBe('open');
    const id = addStay(t, 'Glen Nevis campsite', ['d04', 'd05'], { lat: 56.8, lon: -5.07 });
    expect(stayOfNight(t, 'd04')!.id).toBe(id);
    expect(t.bookings.find((b) => b.id === 'b3')!.dayIds).toEqual(['d02', 'd03']);
    // A night that is added after a stay night stays there too; a deleted day leaves its stay.
    const extra = addDayAfter(t, 'd04', 'Free day')!;
    expect(stayOfNight(t, extra)!.id).toBe(id);
    deleteDay(t, extra);
    expect(t.bookings.find((b) => b.id === id)!.dayIds).toEqual(['d04', 'd05']);
  });

  it('votes on options, one vote per rider, and books the winner', () => {
    const t = trip();
    const a = addOption(t, 'b5', { name: 'B&B in Musselburgh', price: 1340, currency: 'GBP' }, 'r1')!;
    const b = addOption(t, 'b5', { name: 'Hostel', price: 1060, currency: 'GBP', link: 'https://example.org' })!;
    voteOption(t, 'b5', b, 'r2');
    const stay = t.bookings.find((x) => x.id === 'b5')!;
    expect(leadingOption(stay)).toBeUndefined(); // 1 : 1
    voteOption(t, 'b5', a, 'r2'); // r2 changes their mind
    expect(stay.options!.map((o) => o.votes)).toEqual([['r1', 'r2'], []]);
    expect(leadingOption(stay)!.id).toBe(a);
    voteOption(t, 'b5', a, 'r2'); // and takes it back
    expect(stay.options![0].votes).toEqual(['r1']);
    bookOption(t, 'b5', b, 'r3');
    expect(stay).toMatchObject({ title: 'Hostel', status: 'booked', bookedBy: 'r3', price: 1060, link: 'https://example.org' });
    expect(stay.estimate).toBeUndefined();
  });

  it('gives a new option the vote of whoever adds it, unless they already voted on that stay', () => {
    const t = trip();
    const a = addOption(t, 'b5', { name: 'One', currency: 'GBP' }, 'r1')!;
    const b = addOption(t, 'b5', { name: 'Two', currency: 'GBP' }, 'r1')!;
    const stay = t.bookings.find((x) => x.id === 'b5')!;
    expect(stay.options!.find((o) => o.id === a)!.votes).toEqual(['r1']);
    expect(stay.options!.find((o) => o.id === b)!.votes).toEqual([]);
  });

  it('puts options and stays at an address; booking an option moves the stay there', () => {
    const t = trip();
    const stay = t.bookings.find((x) => x.id === 'b5')!;
    const a = addOption(t, 'b5', { name: 'Lodge', currency: 'GBP' })!;
    setSpot(t, 'b5', a, { lat: 56.0123456, lon: -4.9876543, address: 'Lodge Road 1, Spean Bridge' });
    expect(stay.options![0]).toMatchObject({ lat: 56.01235, lon: -4.98765, address: 'Lodge Road 1, Spean Bridge' });
    setSpot(t, 'b5', null, { lat: 55.9, lon: -3.1, address: 'Somewhere else' });
    expect(stay).toMatchObject({ lat: 55.9, lon: -3.1, address: 'Somewhere else' });
    bookOption(t, 'b5', a, 'r1');
    expect(stay).toMatchObject({ lat: 56.01235, lon: -4.98765, address: 'Lodge Road 1, Spean Bridge' });
    setSpot(t, 'b5', a, null);
    expect(stay.options![0].lat).toBeUndefined();
    expect(stay.options![0].address).toBeUndefined();
  });

  it('finds the days that start at a stay and the stops to see on them', () => {
    const t = trip();
    const id = addStay(t, 'Base', ['d03', 'd04']);
    const from = daysFromStay(t, t.bookings.find((b) => b.id === id)!, 'A');
    expect(from.map((d) => d.id)).toEqual(['d04', 'd05']);
    const sights = sightsOf(from);
    expect(sights.every((s) => !['start', 'base', 'ferry', 'fuel'].includes(s.kind))).toBe(true);
    expect(new Set(sights.map((s) => s.lat + ',' + s.lon)).size).toBe(sights.length);
  });
});

describe('chapters', () => {
  it('finds the runs of shared days', () => {
    const t = trip();
    expect(sharedRuns(t)).toEqual([
      { chapterId: 'c1', dayIds: ['d01', 'd02'] },
      { chapterId: 'c2', dayIds: ['d03', 'd04', 'd05'] },
      { chapterId: 'c3', dayIds: ['d06', 'd07', 'd08'] },
    ]);
  });

  it('moves a whole chapter, and the chapter numbers follow', () => {
    const t = trip();
    moveRunTo(t, 2, 1);
    expect(sharedDays(t).map((d) => d.id)).toEqual(['d01', 'd02', 'd06', 'd07', 'd08', 'd03', 'd04', 'd05']);
    expect(t.chapters.map((c) => c.id)).toEqual(['c1', 'c3', 'c2', 'c4']);
    expect(dayDates(t).d06).toBe('2027-08-16');
    // The way home stays at the end.
    expect(ids(t).slice(-3)).toEqual(['d09a', 'd10a', 'd11a']);
  });

  it('starts a new chapter at a day, taking the rest of the run along', () => {
    const t = trip();
    const id = splitChapterAt(t, 'd04', 'Loch Ness days')!;
    expect(t.days.filter((d) => d.chapterId === id).map((d) => d.id)).toEqual(['d04', 'd05']);
    expect(t.chapters.map((c) => c.id)).toEqual(['c1', 'c2', id, 'c3', 'c4']);
    expect(t.chapters[2].stay).toBe(true);
    // At the end of the shared days, the chapter's days on the way home come along.
    const ed = splitChapterAt(t, 'd08', 'Lothian')!;
    expect(t.days.filter((d) => d.chapterId === ed).map((d) => d.id)).toEqual(['d08', 'd09b', 'd10b']);
    // The first day of a chapter cannot start a new one.
    expect(splitChapterAt(t, 'd03', 'x')).toBeNull();
  });

  it('joins and removes chapters without losing a day', () => {
    const t = trip();
    const before = t.days.length;
    mergeChapter(t, 'c3', 'c2');
    expect(t.days.filter((d) => d.chapterId === 'c2').map((d) => d.id)).toEqual(['d03', 'd04', 'd05', 'd06', 'd07', 'd08', 'd09b', 'd10b']);
    expect(t.chapters.map((c) => c.id)).toEqual(['c1', 'c2', 'c4']);
    expect(removeChapter(t, 'c1')).toBe(true); // the first one joins the next
    expect(t.days.filter((d) => d.chapterId === 'c2')).toHaveLength(10);
    expect(t.days).toHaveLength(before);
    setChapter(t, 'c2', { name: 'Scotland', color: '#AD1457' });
    expect(t.chapters[0]).toMatchObject({ name: 'Scotland', color: '#AD1457' });
  });

  it('adds a stay of two days at a new place after a chapter', () => {
    const t = trip();
    const homeBefore = dayDates(t).d11a;
    const r = addChapter(t, { name: 'Loch Lomond', stay: true, days: 2, afterChapterId: 'c2', place: { name: 'Luss', lat: 56.1, lon: -4.64 }, firstTitle: 'Ride to Luss', dayTitle: 'Free day' })!;
    expect(ids(t).slice(4, 8)).toEqual(['d05', ...r.dayIds, 'd06']);
    const [a, b] = r.dayIds.map((id) => t.days.find((d) => d.id === id)!);
    expect(a.noRiding).toBeUndefined();
    expect(en(a.stops[0].name)).toMatch(/Fort William/);
    expect(a.stops[1].name).toBe('Luss');
    expect(b.noRiding).toBe(true);
    // The next day now starts at Luss, and the nights are an open stay.
    expect(t.days.find((d) => d.id === 'd06')!.stops[0].name).toBe('Luss');
    expect(stayOfNight(t, a.id)).toMatchObject({ title: 'Luss', status: 'open', dayIds: r.dayIds });
    expect(t.chapters.map((c) => c.id)).toEqual(['c1', 'c2', r.chapterId, 'c3', 'c4']);
    expect(dayDates(t).d11a).toBe('2027-08-26');
    expect(homeBefore).toBe('2027-08-24');
    expect(ferryHomeBooked(t)).toBe(false);
    t.bookings.find((x) => x.id === 'b6')!.status = 'booked';
    expect(ferryHomeBooked(t)).toBe(true);
  });
});

describe('moving days and stops', () => {
  it('moves a day, and a day dropped into another chapter joins it', () => {
    const t = trip();
    moveDay(t, 'd05', 'd04');
    expect(ids(t).slice(2, 5)).toEqual(['d03', 'd05', 'd04']);
    moveDay(t, 'd05', 'd07');
    expect(t.days.find((d) => d.id === 'd05')!.chapterId).toBe('c3');
    // A shared day cannot go onto one way home.
    moveDay(t, 'd05', 'd10a');
    expect(t.days.find((d) => d.id === 'd05')!.variant).toBeUndefined();
    expect(ids(t, 'B').slice(-4)).toEqual(['d09b', 'd10b', 'd11b', 'd12b']);
  });

  it('moves a stop to another day where it fits best, or to a position', () => {
    const t = trip();
    const d04 = t.days.find((d) => d.id === 'd04')!;
    const urq = d04.stops.find((s) => s.questId === 'urquhart')!;
    moveStopToDay(t, 'd04', urq.id, 'd05');
    const d05 = t.days.find((d) => d.id === 'd05')!;
    expect(d05.stops.some((s) => s.id === urq.id)).toBe(true);
    expect(d04.stops.some((s) => s.id === urq.id)).toBe(false);
    expect(t.quests.find((q) => q.id === 'urquhart')!.dayId).toBe('d05');
    moveStopToDay(t, 'd05', urq.id, 'd04', 1);
    expect(d04.stops[1].id).toBe(urq.id);
    planQuest(t, 'culloden', 'd04', 2);
    expect(d04.stops[2].questId).toBe('culloden');
  });

  it('estimates how many km a place adds or saves', () => {
    const line = [
      { id: 'a', name: 'A', lat: 56, lon: -5, kind: 'stop' as const },
      { id: 'b', name: 'B', lat: 56, lon: -4, kind: 'stop' as const },
    ];
    expect(insertCostKm(line, 1, { lat: 56, lon: -4.5 })).toBeLessThan(0.01);
    expect(addCostKm(line, { lat: 56.2, lon: -4.5 })).toBeGreaterThan(15);
    const three = [line[0], { id: 'c', name: 'C', lat: 56.2, lon: -4.5, kind: 'sight' as const }, line[1]];
    expect(removeSaveKm(three, 1)).toBeCloseTo(addCostKm(line, three[1]), 5);
    expect(addCostKm([line[0]], line[1])).toBeGreaterThan(100); // there and back
  });
});

describe('times work themselves out', () => {
  it('reads and writes times', () => {
    expect(parseTime('9:30')).toBe(570);
    expect(parseTime('09.05')).toBe(545);
    expect(parseTime('25:00')).toBeNull();
    expect(parseTime('')).toBeNull();
    expect(fmtTime(570)).toBe('09:30');
    expect(fmtTime(1450)).toBe('00:10');
  });

  it('counts on from the first stop and waits for fixed times', () => {
    const t = trip();
    const d03 = t.days.find((d) => d.id === 'd03')!;
    const times = stopTimes(d03);
    expect(times[0]).toEqual({ min: 8 * 60 + 30, fixed: true });
    const ferry = d03.stops.findIndex((s) => s.kind === 'ferry');
    expect(times[ferry]!.fixed).toBe(true);
    expect(times[ferry]!.min).toBe(11 * 60 + 30);
    // Later stops come later.
    for (let i = 1; i < times.length; i++) expect(times[i]!.min).toBeGreaterThanOrEqual(times[i - 1]!.min);
    expect(legMinutes(d03)).toHaveLength(d03.stops.length - 1);
  });

  it('says how late the crew would be for a fixed time', () => {
    const t = trip();
    const d04 = t.days.find((d) => d.id === 'd04')!;
    d04.stops[3].time = '09:10'; // Urquhart at 09:10 after leaving at 09:00: impossible
    expect(stopTimes(d04)[3]!.late).toBeGreaterThan(30);
  });

  it('shows only typed times on a day without riding', () => {
    const t = trip();
    const d07 = t.days.find((d) => d.id === 'd07')!;
    d07.stops[0].time = '10:30';
    expect(stopTimes(d07).map((x) => x?.min ?? null)).toEqual([630, null, null]);
  });
});

describe('format 5 → 6 on its own', () => {
  it('can convert a plan without any example days to compare with', () => {
    const m = toV6(v5());
    expect(m.version).toBe(6);
    expect(m.days.find((d) => d.id === 'd04')!.stops[1].time).toBe('09:20');
  });

  it('moves the base stops of a stay to its address, so the days start and end there', () => {
    const t = trip();
    const stay = t.bookings.find((x) => x.id === 'b5')!;
    const at = { lat: 56.88987, lon: -4.92143, address: 'Spean Bridge, Highland' };
    setSpot(t, 'b5', null, at);
    let ends = 0;
    for (const v of ['A', 'B'] as const) {
      const days = planDays(t, v);
      days.forEach((d, i) => {
        if (!stay.dayIds!.includes(d.id)) return;
        for (const s of [d.stops[d.stops.length - 1], days[i + 1]?.stops[0]]) {
          if (s?.kind !== 'base') continue;
          expect([s.lat, s.lon]).toEqual([at.lat, at.lon]);
          expect(s.name).toEqual(stay.title);
          ends++;
        }
      });
    }
    expect(ends).toBeGreaterThan(2);
    // A plan saved before this rule gets its stops moved when it loads.
    const old = trip();
    const b = old.bookings.find((x) => x.id === 'b5')!;
    Object.assign(b, at);
    const night = old.days.find((d) => d.id === b.dayIds![0])!;
    const last = night.stops[night.stops.length - 1];
    expect(last.lat).not.toBe(at.lat);
    syncAllStayStops(old);
    expect(last.lat).toBe(at.lat);
    expect(isTrip(migrate(JSON.parse(JSON.stringify(old))))).toBe(true);
  });

  it('gives a way home more or fewer days, renames it, and takes one way for everyone', () => {
    const t = trip();
    const a = variantDays(t, 'A').length;
    const b = variantDays(t, 'B').length;
    const lastB = variantDays(t, 'B').at(-1)!.id;
    const id = addWayDay(t, 'B', 'Free day')!;
    const tailB = variantDays(t, 'B');
    expect(tailB.length).toBe(b + 1);
    expect(tailB.at(-2)!.id).toBe(id);
    expect(tailB.at(-1)!.id).toBe(lastB);
    expect(variantDays(t, 'A').length).toBe(a);
    expect(removeWayDay(t, 'B')).toBeTruthy();
    expect(variantDays(t, 'B').length).toBe(b);
    expect(variantDays(t, 'B').at(-1)!.id).toBe(lastB);
    setWayLabel(t, 'A', 'A · Through France');
    expect(variantPoll(t)!.options.find((o) => o.id === 'A')!.label).toBe('A · Through France');

    const shared = sharedDays(t).length;
    chooseWay(t, 'B');
    expect(t.days.some((d) => d.variant)).toBe(false);
    expect(sharedDays(t).length).toBe(shared + b);
    expect(variantPoll(t)!.closed).toBe(true);
    const ids = new Set(t.days.map((d) => d.id));
    expect(t.bookings.every((x) => (x.dayIds ?? []).every((d) => ids.has(d)))).toBe(true);
    expect(isTrip(t)).toBe(true);

    splitWay(t, { A: 'A · One', B: 'B · Two', question: 'Which way?' });
    expect(variantDays(t, 'A').length).toBe(1);
    expect(variantDays(t, 'B').length).toBe(1);
    expect(variantDays(t, 'B')[0].stops.some((s) => s.questId)).toBe(false);
    expect(variantPoll(t)!.closed).toBe(false);
    expect(variantPoll(t)!.options.every((o) => o.votes.length === 0)).toBe(true);
    expect(isTrip(t)).toBe(true);
  });

  it('lets the crew choose a night on the ferry, at home or open, and a stay replaces that choice', () => {
    const t = trip();
    const ferry = nights(t, 'A').find((n) => n.kind === 'ferry')!.day;
    setNightKind(t, ferry.id, 'open');
    expect(nightKind(t, ferry)).toBe('open');
    expect(ferry.night).toBe('open');
    setNightKind(t, ferry.id, 'ferry');
    expect(nightKind(t, ferry)).toBe('ferry');
    expect(ferry.night).toBeUndefined(); // the plan works that out by itself
    const open = planDays(t, 'A')[3];
    setNightKind(t, open.id, 'ferry');
    expect(nightKind(t, open)).toBe('ferry');
    expect(stayOfNight(t, open.id)).toBeUndefined();
    setNightStay(t, open.id, 'b5');
    expect(nightKind(t, open)).toBe('stay');
    expect(open.night).toBeUndefined();
    expect(isTrip(t)).toBe(true);
  });

  it('finds nights that do not match their chapter and offers the neighbouring chapter', () => {
    const t = trip();
    expect(chapterStayMismatches(t, 'A')).toEqual([]);
    const b3 = t.bookings.find((b) => b.id === 'b3')!;
    const days = planDays(t, 'A');
    const ch = stayChapter(t, b3, 'A')!;
    expect(t.chapters.find((c) => c.id === ch)!.stay).toBe(true);
    // The first day of the next stay chapter sleeps one night longer at the old base.
    const i = days.findIndex((d, k) => k > 0 && d.chapterId !== ch && days[k - 1].chapterId === ch);
    const next = days[i];
    expect(t.chapters.find((c) => c.id === next.chapterId)!.stay).toBe(true);
    setNightStay(t, next.id, 'b3');
    const [m] = chapterStayMismatches(t, 'A');
    expect(m.day.id).toBe(next.id);
    expect(m.has.id).toBe('b3');
    expect(m.moveTo).toBe(ch);
    setDayChapter(t, next.id, m.moveTo!);
    expect(chapterStayMismatches(t, 'A')).toEqual([]);
  });
});

