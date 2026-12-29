import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Trip } from '../types';
import { createSeed } from '../data/seed';
import { migrate } from '../store';
import { HttpError, SyncEngine, keyFromHash, parseKey, replay, tripLink, type Remote, type SaveResult, type SyncEvent } from './sync';

/** A server in memory that behaves like the Durable Object: a save must build on the newest version. */
class FakeServer implements Remote {
  rev = 1;
  doc: Trip;
  saves: { baseRev: number; label?: string }[] = [];
  fail: HttpError | null = null;
  /** Runs before a save is answered (e.g. someone else saves first) */
  before: (() => void) | null = null;
  constructor(doc: Trip) {
    this.doc = structuredClone(doc);
  }
  /** Someone else saves a change */
  other(fn: (d: Trip) => void): { rev: number; trip: Trip } {
    const d = structuredClone(this.doc);
    fn(d);
    this.doc = d;
    this.rev++;
    return { rev: this.rev, trip: structuredClone(d) };
  }
  async save(baseRev: number, trip: Trip, label?: string): Promise<SaveResult> {
    this.saves.push({ baseRev, label });
    if (this.fail) throw this.fail;
    this.before?.();
    this.before = null;
    if (baseRev !== this.rev) return { ok: false, rev: this.rev, trip: structuredClone(this.doc) };
    this.doc = structuredClone(trip);
    this.rev++;
    return { ok: true, rev: this.rev };
  }
}

const voteFor = (pollId: string, option: string, rider: string) => (d: Trip) => {
  d.polls.find((p) => p.id === pollId)!.options.find((o) => o.id === option)!.votes.push(rider);
};
const votes = (t: Trip, pollId: string, option: string) => t.polls.find((p) => p.id === pollId)!.options.find((o) => o.id === option)!.votes;

function setup() {
  const seed = createSeed();
  const server = new FakeServer(seed);
  const events: SyncEvent[] = [];
  const engine = new SyncEngine(server, { rev: 1, trip: structuredClone(seed) }, migrate, (e) => events.push(e), 500);
  return { seed, server, engine, events };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('trip links', () => {
  it('reads the key from a link and refuses broken ones', () => {
    const k = parseKey('Abcdefgh12345678.Secret0123456789abcdefgh')!;
    expect(k).toEqual({ id: 'Abcdefgh12345678', secret: 'Secret0123456789abcdefgh' });
    expect(keyFromHash('#trip=Abcdefgh12345678.Secret0123456789abcdefgh')).toEqual(k);
    expect(tripLink(k, 'https://example.org/')).toBe('https://example.org/#trip=Abcdefgh12345678.Secret0123456789abcdefgh');
    for (const bad of ['', 'abc', 'Abcdefgh12345678', 'Abcdefgh12345678.short', 'Abcdefgh12345678.Secret0123456789abcdefgh.x', 'Abc-efgh12345678.Secret0123456789abcdefgh']) expect(parseKey(bad)).toBeNull();
    expect(keyFromHash('#route')).toBeNull();
  });
});

describe('sync engine', () => {
  it('shows a change at once and sends quick changes together', async () => {
    const { server, engine, events } = setup();
    engine.apply({ fn: voteFor('return', 'A', 'r1') });
    engine.apply({ fn: voteFor('freeday', engine.local.polls[2].options[0].id, 'r1'), label: 'Voted' });
    expect(votes(engine.local, 'return', 'A')).toContain('r1');
    expect(server.saves).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(600);
    expect(server.saves).toEqual([{ baseRev: 1, label: 'Voted' }]);
    expect(engine.rev).toBe(2);
    expect(engine.status).toBe('saved');
    expect(votes(server.doc, 'return', 'A')).toContain('r1');
    expect(events.at(-1)?.status).toBe('saved');
  });

  it('keeps both changes when someone else saved first', async () => {
    const { server, engine, events } = setup();
    server.other(voteFor('return', 'B', 'r2'));
    engine.apply({ fn: voteFor('return', 'A', 'r1') });
    await vi.advanceTimersByTimeAsync(600);
    await vi.advanceTimersByTimeAsync(10);
    expect(server.saves.map((s) => s.baseRev)).toEqual([1, 2]);
    expect(server.rev).toBe(3);
    expect(votes(server.doc, 'return', 'A')).toEqual(['r1']);
    expect(votes(server.doc, 'return', 'B')).toEqual(['r2']);
    expect(votes(engine.local, 'return', 'B')).toEqual(['r2']);
    expect(events.some((e) => e.remote)).toBe(true);
  });

  it('does not apply its own change twice when the live update arrives before the answer', async () => {
    const { server, engine } = setup();
    engine.apply({ fn: voteFor('return', 'A', 'r1') });
    // The server's broadcast of our own save reaches us while the save is still on its way.
    server.before = () => engine.receive(server.rev + 1, (() => {
      const d = structuredClone(engine.local);
      return d;
    })());
    await vi.advanceTimersByTimeAsync(600);
    expect(engine.rev).toBe(2);
    expect(votes(engine.local, 'return', 'A')).toEqual(['r1']);
  });

  it('applies a live change from someone else on top of changes not sent yet', () => {
    const { server, engine } = setup();
    engine.apply({ fn: voteFor('return', 'A', 'r1') });
    const theirs = server.other(voteFor('return', 'B', 'r2'));
    engine.receive(theirs.rev, theirs.trip);
    expect(votes(engine.local, 'return', 'A')).toEqual(['r1']);
    expect(votes(engine.local, 'return', 'B')).toEqual(['r2']);
    expect(engine.rev).toBe(2);
    // Old or repeated updates are ignored.
    engine.receive(1, createSeed());
    expect(votes(engine.local, 'return', 'B')).toEqual(['r2']);
  });

  it('drops an undo that would erase someone else’s change, and says so', async () => {
    const { server, engine, events } = setup();
    const before = structuredClone(engine.local);
    engine.apply({ fn: voteFor('return', 'A', 'r1') });
    await vi.advanceTimersByTimeAsync(600);
    server.other(voteFor('return', 'B', 'r2'));
    engine.apply({ replace: before, label: 'undo' });
    await vi.advanceTimersByTimeAsync(600);
    expect(events.some((e) => e.dropped === 1)).toBe(true);
    expect(votes(engine.local, 'return', 'B')).toEqual(['r2']);
    expect(votes(engine.local, 'return', 'A')).toEqual(['r1']);
  });

  it('keeps changes while offline and sends them later', async () => {
    const { server, engine } = setup();
    server.fail = new HttpError(0, 'offline');
    engine.apply({ fn: voteFor('return', 'A', 'r1') });
    await vi.advanceTimersByTimeAsync(600);
    expect(engine.status).toBe('offline');
    expect(engine.busy).toBe(true);
    server.fail = null;
    await vi.advanceTimersByTimeAsync(2100);
    expect(engine.status).toBe('saved');
    expect(votes(server.doc, 'return', 'A')).toEqual(['r1']);
  });

  it('stops when the link no longer works', async () => {
    const { server, engine } = setup();
    server.fail = new HttpError(404, 'not found');
    engine.apply({ fn: voteFor('return', 'A', 'r1') });
    await vi.advanceTimersByTimeAsync(600);
    expect(engine.status).toBe('gone');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.saves).toHaveLength(1);
  });

  it('drops a change that no longer fits instead of breaking', () => {
    const seed = createSeed();
    const { doc, kept, dropped } = replay(seed, [{ fn: (d) => void (d.days.find((x) => x.id === 'nope')!.title = 'x') }, { fn: voteFor('return', 'A', 'r1') }]);
    expect(dropped).toBe(1);
    expect(kept).toHaveLength(1);
    expect(votes(doc, 'return', 'A')).toEqual(['r1']);
  });
});
