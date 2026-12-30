import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Challenge, Lang, PackItem, Rider, Text, Trip } from './types';
import { createSeed, seedDaysV5 } from './data/seed';
import { syncAllStayStops, toV6, type TripV5 } from './lib/stays';
import { MORE_IDEA_IDS, SEED_WIKI, V3_CHALLENGE_COUNT, V3_PACK_COUNT, V4_NOTE_UPDATES } from './data/extras';
import { makeT, riderName, tx as txRaw, type TFn } from './i18n';
import { HttpError, LiveSocket, SyncEngine, api, formatKey, keyFromHash, parseKey, tripLink, type HistoryEntry, type SyncEvent, type SyncStatus, type TripKey } from './lib/sync';

/**
 * The whole trip is one JSON document. Every change goes through update().
 * Without a trip link it lives in this browser only (localStorage). With a trip link (#trip=<id>.<secret>) it lives
 * on Cloudflare and every change is sent there and to everyone who has the plan open (see lib/sync.ts).
 */

const TRIP_KEY = 'highland-run.trip.v1';
const ME_KEY = 'highland-run.me';
const LANG_KEY = 'highland-run.lang';
/** The key of the shared trip this browser uses */
const SHARED_KEY = 'highland-run.trip-key';
/** Last known copy of a shared trip, shown at once on the next visit and kept while offline */
const cacheKey = (id: string) => `highland-run.shared.${id}`;
/** Who you are, per shared trip (riders are per trip) */
const meKeyFor = (key: TripKey | null) => (key ? `${ME_KEY}.${key.id}` : ME_KEY);

interface SharedCache {
  rev: number;
  doc: Trip;
  /** Changes made here that the server may not have yet */
  dirty: boolean;
}

function readCache(id: string): SharedCache | null {
  try {
    const c = JSON.parse(localStorage.getItem(cacheKey(id)) ?? 'null') as SharedCache | null;
    const doc = c && migrate(c.doc);
    return c && doc ? { ...c, doc } : null;
  } catch {
    return null;
  }
}

function writeCache(id: string, c: SharedCache) {
  try {
    localStorage.setItem(cacheKey(id), JSON.stringify(c));
  } catch {
    /* storage full: the server still has it */
  }
}

/** The trip link opened now, or the one used before on this device. The secret is removed from the address bar. */
function initialKey(): TripKey | null {
  const fromLink = keyFromHash(location.hash);
  if (fromLink) {
    localStorage.setItem(SHARED_KEY, formatKey(fromLink));
    history.replaceState(null, '', location.pathname + location.search + '#start');
    return fromLink;
  }
  return parseKey(localStorage.getItem(SHARED_KEY));
}

function looksLikeTrip(x: unknown): boolean {
  const t = x as Trip;
  return (
    !!t &&
    typeof t.title === 'string' &&
    ['riders', 'chapters', 'days', 'quests', 'polls', 'bookings', 'expenses', 'crossings'].every((k) => Array.isArray((t as never)[k]))
  );
}

export function isTrip(x: unknown): x is Trip {
  const t = x as Trip;
  return looksLikeTrip(x) && t.version === 6 && typeof t.startDate === 'string' && Array.isArray(t.packing) && Array.isArray(t.challenges);
}

type TripV2 = Omit<TripV5, 'version' | 'packing' | 'challenges'> & { version: 2; packing?: PackItem[]; challenges?: Challenge[] };
type TripV3 = Omit<TripV5, 'version'> & { version: 3 };
type TripV4 = Omit<TripV5, 'version'> & { version: 4 };

/** Version 1 stored a date per day: the order of the days now comes from those dates, and day 1 becomes startDate. */
function v1to2(old: Omit<TripV2, 'version' | 'days' | 'startDate'> & { version: 1; days: (TripV5['days'][number] & { date?: string })[] }): TripV2 {
  const sorted = [...old.days].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.id.localeCompare(b.id));
  const startDate = sorted.find((d) => !d.variant)?.date ?? '2027-08-14';
  const shared = sorted.filter((d) => !d.variant);
  const rest = sorted.filter((d) => d.variant);
  const days = [...shared, ...rest].map(({ date: _date, ...d }) => d);
  const seed = createSeed();
  const known = new Set(old.quests.map((q) => q.id));
  const quests = [...old.quests, ...seed.quests.filter((q) => !known.has(q.id) && !MORE_IDEA_IDS.includes(q.id))];
  return { ...old, version: 2, startDate, days, quests } as TripV2;
}

// Texts of the version 2 plan that still had fixed dates in them. Only these are replaced; anything the crew wrote stays.
const OLD_WHEN: Record<string, string> = {
  b1: 'Sat 14 Aug · 17:30',
  b2: 'Mon 16 Aug · late morning',
  b3: '15–19 Aug · 4 nights',
  b4: 'Tue 17 Aug',
  b5: 'From 19 Aug · 3 or 5 nights',
  b6: 'Sun 22 or Tue 24 Aug · 17:00',
  b7: 'Mon 23 Aug · 1 night',
};
const OLD_QUESTION: Record<string, string> = { return: 'Ferry home: 22 or 24 August?', freeday: 'What are you doing on the free day (Wed 18 Aug)?' };
const OLD_OPTION: Record<string, string> = { A: 'A · Sun 22 Aug, then Belgium', B: 'B · Tue 24 Aug, then split up' };
const enText = (x?: Text) => (typeof x === 'string' ? x : x?.en);

/** Version 3: dates of bookings and polls follow the plan, photos for the places, more ideas, challenges and the packing list. */
function v2to3(old: TripV2): TripV3 {
  const seed = createSeed();
  const bookings = old.bookings.map((b) => {
    const sb = seed.bookings.find((x) => x.id === b.id);
    if (!sb || b.dayIds) return b;
    const out = { ...b, dayIds: sb.dayIds };
    if (enText(b.when) === OLD_WHEN[b.id]) {
      if (sb.when) out.when = sb.when;
      else delete out.when;
    }
    return out;
  });
  const polls = old.polls.map((p) => {
    const sp = seed.polls.find((x) => x.id === p.id);
    if (!sp) return p;
    const options = p.options.map((o) => {
      const so = sp.options.find((x) => x.id === o.id);
      return so && p.id === 'return' && enText(o.label) === OLD_OPTION[o.id] ? { ...o, label: so.label } : o;
    });
    return {
      ...p,
      options,
      ...(enText(p.question) === OLD_QUESTION[p.id] ? { question: sp.question } : {}),
      ...(sp.dayId && !p.dayId ? { dayId: sp.dayId } : {}),
    };
  });
  const known = new Set(old.quests.map((q) => q.id));
  const quests = old.quests
    .map((q) => {
      const w = SEED_WIKI[q.id];
      return w && !q.wiki ? { ...q, wiki: w[0], ...(w[1] && !q.tag ? { tag: w[1] } : {}) } : q;
    })
    .concat(seed.quests.filter((q) => MORE_IDEA_IDS.includes(q.id) && !known.has(q.id)));
  const chapters = old.chapters.map((c) => (seed.chapters.find((x) => x.id === c.id)?.stay && c.stay === undefined ? { ...c, stay: true } : c));
  return { ...old, version: 3, bookings, polls, quests, chapters, packing: old.packing ?? seed.packing, challenges: old.challenges ?? seed.challenges };
}

/** Version 4: the vote on where we sleep, camping kit and hikes for the packing list, more hiking challenges. */
function v3to4(old: TripV3): TripV4 {
  const seed = createSeed();
  const polls = [...old.polls];
  const sleep = seed.polls.find((p) => p.id === 'sleep');
  if (sleep && !polls.some((p) => p.id === 'sleep')) polls.splice(polls.findIndex((p) => p.id === 'return') + 1, 0, sleep);
  const has = (list: { id: string }[], id: string) => list.some((x) => x.id === id);
  const packing = [...old.packing, ...seed.packing.slice(V3_PACK_COUNT).filter((x) => !has(old.packing, x.id))];
  const challenges = [...old.challenges, ...seed.challenges.slice(V3_CHALLENGE_COUNT).filter((x) => !has(old.challenges, x.id))];
  return { ...old, version: 4, polls, packing, challenges };
}

/** Version 5 corrects two packing notes (ETA price, green card), unless someone edited them. */
function v4to5(old: TripV4): TripV5 {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const packing = old.packing.map((p) => {
    const u = V4_NOTE_UPDATES.find((x) => x.id === p.id && same(x.old, p.note));
    return u ? { ...p, note: u.now } : p;
  });
  return { ...old, version: 5, packing };
}

/** Brings a saved trip (or a backup file) up to the current format, or returns null if it is not a trip. */
export function migrate(x: unknown): Trip | null {
  if (isTrip(x)) return syncAllStayStops(x);
  if (!looksLikeTrip(x)) return null;
  let t = x as { version: number };
  if (t.version === 1) t = v1to2(t as never);
  if (t.version === 2) t = v2to3(t as TripV2);
  if (t.version === 3) t = v3to4(t as TripV3);
  if (t.version === 4) t = v4to5(t as TripV4);
  if (t.version === 5) return toV6(t as TripV5, seedDaysV5);
  return null;
}

function loadTrip(): Trip {
  try {
    const raw = localStorage.getItem(TRIP_KEY);
    if (raw) {
      const t = migrate(JSON.parse(raw));
      if (t) return t;
    }
  } catch {
    /* corrupted storage: start fresh */
  }
  return createSeed();
}

function initialLang(): Lang {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === 'en' || saved === 'de') return saved;
  return navigator.language?.toLowerCase().startsWith('de') ? 'de' : 'en';
}

export interface UndoInfo {
  label: string;
  prev: Trip;
  at: number;
}

interface Store {
  trip: Trip;
  /** Changes the trip. With a label, the change can be undone from the toast. */
  update: (fn: (draft: Trip) => void, undoLabel?: string) => void;
  undo: UndoInfo | null;
  doUndo: () => void;
  clearUndo: () => void;
  /** Puts a whole plan in place (backup import, reset). */
  replace: (trip: Trip, label?: string) => void;
  sync: Sync;
  me: string | null;
  setMe: (id: string | null) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFn;
  tx: (text: Text | undefined) => string;
  /** display name of a rider ("Rider 3" becomes "Fahrer 3" in German) */
  rn: (r: Rider | undefined) => string;
}

export type SyncState = SyncStatus | 'local' | 'loading' | 'unreachable' | 'newer';

export interface Sync {
  mode: 'local' | 'shared';
  state: SyncState;
  /** The WebSocket for live changes is connected */
  live: boolean;
  /** The secret link of the shared trip */
  link: string | null;
  /** Something to tell once: own changes that could not be kept */
  notice: 'dropped' | 'offlineLost' | null;
  clearNotice: () => void;
  /** Puts this browser's plan online. Needs the creation code. */
  goOnline: (code: string) => Promise<void>;
  /** Uses this browser's own plan again; the shared plan stays online. */
  leave: () => void;
  retry: () => void;
  history: () => Promise<HistoryEntry[]>;
  restore: (rev: number) => Promise<void>;
  /** A new secret link; the old one stops working. */
  newLink: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [key, setKeyState] = useState<TripKey | null>(initialKey);
  const keyRef = useRef(key);
  keyRef.current = key;
  const [trip, setTrip] = useState<Trip>(() => (key ? (readCache(key.id)?.doc ?? createSeed()) : loadTrip()));
  const [state, setState] = useState<SyncState>(() => (!key ? 'local' : readCache(key.id) ? 'saving' : 'loading'));
  const [live, setLive] = useState(false);
  const [notice, setNotice] = useState<Sync['notice']>(null);
  const [attempt, setAttempt] = useState(0);
  const [me, setMeState] = useState<string | null>(() => localStorage.getItem(meKeyFor(key)));
  const meRef = useRef(me);
  meRef.current = me;
  const [lang, setLangState] = useState<Lang>(initialLang);
  const skipSave = useRef(false);
  const [undo, setUndo] = useState<UndoInfo | null>(null);
  const tripRef = useRef(trip);
  tripRef.current = trip;
  const undoRef = useRef<UndoInfo | null>(null);
  const engineRef = useRef<SyncEngine | null>(null);
  const socketRef = useRef<LiveSocket | null>(null);

  const clearUndo = useCallback(() => {
    undoRef.current = null;
    setUndo(null);
  }, []);

  // Local mode: save in this browser.
  useEffect(() => {
    if (key) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    localStorage.setItem(TRIP_KEY, JSON.stringify(trip));
  }, [trip, key]);

  // Local mode: keep several open tabs in sync (handy for testing as different riders).
  useEffect(() => {
    if (key) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === TRIP_KEY && e.newValue) {
        try {
          const parsed = migrate(JSON.parse(e.newValue));
          if (parsed) {
            skipSave.current = true;
            setTrip(parsed);
          }
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  // Shared mode: load from the server, then send changes and receive everyone else's live.
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    let engine: SyncEngine | null = null;
    let socket: LiveSocket | null = null;
    const cache = readCache(key.id);

    const onEvent = (e: SyncEvent) => {
      if (cancelled || !engine) return;
      if (e.newer) {
        engine.stop();
        setState('newer');
        return;
      }
      tripRef.current = e.trip;
      setTrip(e.trip);
      setState(e.status);
      if (e.remote) clearUndo();
      if (e.dropped) setNotice('dropped');
      writeCache(key.id, { rev: engine.rev, doc: e.trip, dirty: engine.busy });
    };
    const start = (rev: number, doc: Trip, offlineEdits?: Trip) => {
      engine = new SyncEngine(api.remote(key, () => meRef.current), { rev, trip: doc }, migrate, onEvent);
      engineRef.current = engine;
      tripRef.current = doc;
      setTrip(doc);
      setState('saved');
      if (offlineEdits) engine.apply({ replace: offlineEdits });
      socket = new LiveSocket(
        key,
        () => engine!.rev,
        (r, t) => engine!.receive(r, t),
        () => !cancelled && setState('gone'),
        (on) => !cancelled && setLive(on),
      );
      socketRef.current = socket;
    };

    (async () => {
      try {
        const server = await api.load(key);
        if (cancelled) return;
        const doc = migrate(server.trip);
        if (!doc) return setState('newer');
        // Changes made on this device while it was offline: kept if nobody saved in between.
        let offlineEdits: Trip | undefined;
        if (cache?.dirty && JSON.stringify(cache.doc) !== JSON.stringify(doc)) {
          if (cache.rev === server.rev) offlineEdits = cache.doc;
          else setNotice('offlineLost');
        }
        start(server.rev, doc, offlineEdits);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof HttpError && e.status === 404) return setState('gone');
        if (!cache) return setState('unreachable');
        // Offline with a copy: keep planning, changes go out when the connection is back.
        start(cache.rev, cache.doc);
        setState('offline');
      }
    })();

    const flush = () => document.visibilityState === 'hidden' && void engineRef.current?.flush();
    const wake = () => {
      socketRef.current?.nudge();
      void engineRef.current?.flush();
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('online', wake);
    window.addEventListener('focus', wake);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('online', wake);
      window.removeEventListener('focus', wake);
      (engine as SyncEngine | null)?.stop();
      (socket as LiveSocket | null)?.close();
      engineRef.current = null;
      socketRef.current = null;
      setLive(false);
    };
  }, [key, attempt, clearUndo]);

  const update = useCallback((fn: (draft: Trip) => void, undoLabel?: string) => {
    const stamp = (d: Trip) => {
      fn(d);
      d.updatedAt = new Date().toISOString();
    };
    const prev = tripRef.current;
    if (keyRef.current) {
      const engine = engineRef.current;
      if (!engine) return; // still loading: the page is not shown yet
      engine.apply({ fn: stamp, label: undoLabel });
    } else {
      const draft = structuredClone(prev);
      stamp(draft);
      tripRef.current = draft;
      setTrip(draft);
    }
    if (undoLabel) {
      const u = { label: undoLabel, prev, at: Date.now() };
      undoRef.current = u;
      setUndo(u);
    }
  }, []);

  const doUndo = useCallback(() => {
    const u = undoRef.current;
    if (!u) return;
    if (keyRef.current) engineRef.current?.apply({ replace: u.prev, label: '↶ ' + u.label });
    else {
      tripRef.current = u.prev;
      setTrip(u.prev);
    }
    clearUndo();
  }, [clearUndo]);

  const replace = useCallback(
    (next: Trip, label?: string) => {
      const t = migrate(structuredClone(next));
      if (t) {
        if (keyRef.current) engineRef.current?.apply({ replace: t, label });
        else {
          tripRef.current = t;
          setTrip(t);
        }
      }
      clearUndo();
    },
    [clearUndo],
  );

  const setMe = useCallback((id: string | null) => {
    const k = meKeyFor(keyRef.current);
    if (id) localStorage.setItem(k, id);
    else localStorage.removeItem(k);
    setMeState(id);
  }, []);

  /** Switches between the local plan and a shared trip (or another link). */
  const switchKey = useCallback(
    (k: TripKey | null) => {
      if (k) localStorage.setItem(SHARED_KEY, formatKey(k));
      else localStorage.removeItem(SHARED_KEY);
      const cache = k && readCache(k.id);
      const doc = k ? (cache?.doc ?? tripRef.current) : loadTrip();
      skipSave.current = !k;
      tripRef.current = doc;
      setTrip(doc);
      setState(!k ? 'local' : cache ? 'saving' : 'loading');
      setMeState(localStorage.getItem(meKeyFor(k)));
      setNotice(null);
      clearUndo();
      setKeyState(k);
    },
    [clearUndo],
  );

  const sync = useMemo<Sync>(
    () => ({
      mode: key ? 'shared' : 'local',
      state,
      live,
      link: key ? tripLink(key) : null,
      notice,
      clearNotice: () => setNotice(null),
      goOnline: async (code) => {
        const doc = tripRef.current;
        const res = await api.create(code, doc, meRef.current);
        const k = { id: res.id, secret: res.secret };
        writeCache(k.id, { rev: res.rev, doc, dirty: false });
        if (meRef.current) localStorage.setItem(meKeyFor(k), meRef.current);
        switchKey(k);
      },
      leave: () => {
        if (key) {
          localStorage.removeItem(cacheKey(key.id));
          localStorage.removeItem(meKeyFor(key));
        }
        switchKey(null);
      },
      retry: () => {
        setState(key && readCache(key.id) ? 'saving' : 'loading');
        setAttempt((n) => n + 1);
      },
      history: () => (key ? api.history(key) : Promise.resolve([])),
      restore: async (rev) => {
        if (!key) return;
        await api.restore(key, rev, meRef.current);
        const now = await api.load(key);
        engineRef.current?.receive(now.rev, now.trip);
      },
      newLink: async () => {
        if (!key) return;
        await engineRef.current?.flush();
        const k = await api.rotate(key);
        const cache = readCache(key.id);
        if (cache) writeCache(k.id, cache);
        switchKey(k);
      },
    }),
    [key, state, live, notice, switchKey],
  );

  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(LANG_KEY, l);
    document.documentElement.lang = l;
    setLangState(l);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Stable per language, so components (e.g. the map pins) only redraw when the language changes.
  const t = useMemo(() => makeT(lang), [lang]);
  const tx = useCallback((text: Text | undefined) => txRaw(text, lang), [lang]);
  const rn = useCallback((r: Rider | undefined) => (r ? riderName(r.name, lang) : '?'), [lang]);

  const value = useMemo<Store>(() => {
    const validMe = me && trip.riders.some((r) => r.id === me) ? me : null;
    return { trip, update, undo, doUndo, clearUndo, replace, sync, me: validMe, setMe, lang, setLang, t, tx, rn };
  }, [trip, update, undo, doUndo, clearUndo, replace, sync, me, setMe, lang, setLang, t, tx, rn]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
