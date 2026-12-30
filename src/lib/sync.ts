import type { Trip } from '../types';

/**
 * Shared trips: the plan lives in a Cloudflare Durable Object (see worker/index.ts) and is opened with a secret link
 * like https://…/#trip=<id>.<secret>. The part after # is never sent to a server when the link is opened.
 *
 * Every change is a function on the plan (the same ones update() uses). Changes are applied here at once, sent in
 * small batches, and if someone else saved in between, they are applied again on top of the newer plan. So two
 * riders ticking different things at the same moment both keep their change.
 */

export interface TripKey {
  id: string;
  secret: string;
}

const ID_RE = /^[A-Za-z0-9]{16,40}$/;
const SECRET_RE = /^[A-Za-z0-9]{20,64}$/;

export function parseKey(s: string | null | undefined): TripKey | null {
  if (!s) return null;
  const [id, secret, ...rest] = s.trim().split('.');
  if (rest.length || !id || !secret || !ID_RE.test(id) || !SECRET_RE.test(secret)) return null;
  return { id, secret };
}

export const formatKey = (k: TripKey) => `${k.id}.${k.secret}`;

/** The key from a link's fragment (#trip=… , also next to other parts like #trip=…&route). */
export function keyFromHash(hash: string): TripKey | null {
  const m = /(?:^#|&)trip=([^&]+)/.exec(hash);
  return m ? parseKey(decodeURIComponent(m[1])) : null;
}

export function tripLink(k: TripKey, base = location.origin + location.pathname): string {
  return `${base}#trip=${formatKey(k)}`;
}

/* ---------- talking to the server ---------- */

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type SaveResult = { ok: true; rev: number } | { ok: false; rev: number; trip: unknown };

export interface Remote {
  save(baseRev: number, trip: Trip, label: string | undefined): Promise<SaveResult>;
}

export interface HistoryEntry {
  rev: number;
  ts: number;
  by: string | null;
  label: string | null;
  restorable: boolean;
}

async function call(path: string, init: RequestInit & { key?: TripKey; body?: string } = {}): Promise<Response> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (init.key) headers.authorization = `Bearer ${formatKey(init.key)}`;
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, cache: 'no-store' });
  } catch {
    throw new HttpError(0, 'offline');
  }
  if (!res.ok && res.status !== 409) throw new HttpError(res.status, (await res.json().catch(() => null))?.error ?? res.statusText);
  return res;
}

export const api = {
  async create(code: string, trip: Trip, by: string | null): Promise<TripKey & { rev: number }> {
    return (await call('api/trips', { method: 'POST', body: JSON.stringify({ code, trip, by }) })).json();
  },
  async load(key: TripKey): Promise<{ rev: number; trip: unknown }> {
    return (await call('api/trip', { key })).json();
  },
  async history(key: TripKey): Promise<HistoryEntry[]> {
    return (await (await call('api/trip/history', { key })).json()).revs;
  },
  async restore(key: TripKey, rev: number, by: string | null): Promise<number> {
    return (await (await call('api/trip/restore', { key, method: 'POST', body: JSON.stringify({ rev, by }) })).json()).rev;
  },
  async rotate(key: TripKey): Promise<TripKey> {
    const { secret } = await (await call('api/trip/rotate', { key, method: 'POST' })).json();
    return { id: key.id, secret };
  },
  remote(key: TripKey, by: () => string | null): Remote {
    return {
      async save(baseRev, trip, label) {
        const res = await call('api/trip', { key, method: 'PUT', body: JSON.stringify({ baseRev, trip, by: by(), label }) });
        const body = await res.json();
        return res.status === 409 ? { ok: false, rev: body.rev, trip: body.trip } : { ok: true, rev: body.rev };
      },
    };
  },
};

/* ---------- the sync engine ---------- */

/** A change: a function on a copy of the plan, or a whole plan (undo, backup import). */
export interface Op {
  fn?: (draft: Trip) => void;
  replace?: Trip;
  label?: string;
}

export type SyncStatus = 'saved' | 'saving' | 'offline' | 'gone';

export interface SyncEvent {
  trip: Trip;
  status: SyncStatus;
  /** Someone else's change arrived (the undo bar no longer fits). */
  remote?: boolean;
  /** Own changes that could not be applied on top of someone else's (e.g. an undo). */
  dropped?: number;
  /** The server has the plan in a newer format than this page knows: reload. Nothing is sent any more. */
  newer?: boolean;
}

function run(doc: Trip, op: Op): Trip {
  if (op.replace) return structuredClone(op.replace);
  const d = structuredClone(doc);
  op.fn!(d);
  return d;
}

/** Applies own changes again on top of a newer plan. Whole-plan replacements would erase the other change: dropped. */
export function replay(base: Trip, ops: Op[]): { doc: Trip; kept: Op[]; dropped: number } {
  let doc = base;
  const kept: Op[] = [];
  let dropped = 0;
  for (const op of ops) {
    if (op.replace) {
      dropped++;
      continue;
    }
    try {
      doc = run(doc, op);
      kept.push(op);
    } catch {
      dropped++;
    }
  }
  return { doc, kept, dropped };
}

export class SyncEngine {
  rev: number;
  /** The plan as the server has it (rev) */
  base: Trip;
  /** base plus own changes not saved yet: what this browser shows */
  local: Trip;
  status: SyncStatus = 'saved';
  private pending: Op[] = [];
  private inflight: Op[] | null = null;
  private queued: { rev: number; trip: Trip } | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private retryMs = 0;
  private stopped = false;

  constructor(
    private remote: Remote,
    start: { rev: number; trip: Trip },
    private parse: (x: unknown) => Trip | null,
    private onEvent: (e: SyncEvent) => void,
    private delay = 500,
  ) {
    this.rev = start.rev;
    this.base = start.trip;
    this.local = start.trip;
  }

  get busy(): boolean {
    return !!this.inflight || this.pending.length > 0;
  }

  apply(op: Op) {
    if (this.stopped) return;
    this.local = run(this.local, op);
    this.pending.push(op);
    this.emit({});
    this.schedule(this.delay);
  }

  /** A newer plan from the server (live update or answer to a save). */
  receive(rev: number, raw: unknown) {
    if (this.stopped || rev <= this.rev) return;
    const trip = this.parse(raw);
    if (!trip) return this.emit({ newer: true });
    if (this.inflight) {
      // Wait for our own save to come back: it tells whether this already contains our change.
      if (!this.queued || rev > this.queued.rev) this.queued = { rev, trip };
      return;
    }
    this.rebase(rev, trip);
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private rebase(rev: number, trip: Trip) {
    this.rev = rev;
    this.base = trip;
    const { doc, kept, dropped } = replay(trip, this.pending);
    this.pending = kept;
    this.local = doc;
    this.emit({ remote: true, dropped });
  }

  private emit(extra: Partial<SyncEvent>) {
    this.onEvent({ trip: this.local, status: this.status, ...extra });
  }

  private setStatus(s: SyncStatus) {
    if (this.status === s) return;
    this.status = s;
    this.emit({});
  }

  private schedule(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  /** Sends what is waiting. Runs by itself; call it to send at once (e.g. when the page is being hidden). */
  async flush(): Promise<void> {
    if (this.stopped || this.inflight || !this.pending.length) return;
    const ops = this.pending;
    this.pending = [];
    this.inflight = ops;
    const doc = this.local;
    const labels = ops.map((o) => o.label).filter(Boolean) as string[];
    const label = labels.length ? labels.slice(0, 3).join(' · ') + (labels.length > 3 ? ` (+${labels.length - 3})` : '') : undefined;
    this.setStatus('saving');
    try {
      const r = await this.remote.save(this.rev, doc, label);
      this.inflight = null;
      this.retryMs = 0;
      if (r.ok) {
        this.rev = r.rev;
        this.base = doc;
      } else {
        // Someone saved first: apply ours again on top of theirs and try once more.
        this.pending = [...ops, ...this.pending];
        const theirs = this.parse(r.trip);
        if (!theirs) {
          this.stop();
          return this.emit({ newer: true });
        }
        this.rebase(r.rev, theirs);
      }
      const q = this.queued;
      this.queued = null;
      if (q && q.rev > this.rev) this.rebase(q.rev, q.trip);
      if (this.pending.length) {
        this.schedule(r.ok ? this.delay : 0);
        this.setStatus('saving');
      } else this.setStatus('saved');
    } catch (e) {
      this.inflight = null;
      this.pending = [...ops, ...this.pending];
      if (e instanceof HttpError && (e.status === 401 || e.status === 403 || e.status === 404)) {
        this.setStatus('gone');
        this.stop();
        return;
      }
      this.retryMs = Math.min(30_000, Math.max(2_000, this.retryMs * 2));
      this.setStatus('offline');
      this.schedule(this.retryMs);
    }
  }
}

/* ---------- live updates ---------- */

/** Keeps a WebSocket open to the trip and reconnects after a drop. Calls onState with each newer plan. */
export class LiveSocket {
  private ws: WebSocket | null = null;
  private retry = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private ping: ReturnType<typeof setInterval> | undefined;
  private closed = false;

  constructor(
    private key: TripKey,
    private rev: () => number,
    private onState: (rev: number, trip: unknown) => void,
    private onGone: () => void,
    private onOnline: (online: boolean) => void,
  ) {
    this.open();
  }

  private open() {
    if (this.closed) return;
    const url = new URL(`api/ws?id=${this.key.id}`, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'hello', secret: this.key.secret, rev: this.rev() }));
      this.retry = 0;
      this.onOnline(true);
      clearInterval(this.ping);
      this.ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), 45_000);
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      try {
        const m = JSON.parse(e.data);
        if (m.type === 'state') this.onState(m.rev, m.trip);
      } catch {
        /* ignore */
      }
    };
    ws.onclose = (e) => {
      clearInterval(this.ping);
      this.ws = null;
      if (this.closed) return;
      if (e.code === 4001) {
        this.closed = true;
        this.onGone();
        return;
      }
      this.onOnline(false);
      this.retry = Math.min(30_000, Math.max(1_000, this.retry * 2));
      this.timer = setTimeout(() => this.open(), this.retry);
    };
  }

  /** After coming back online or to the tab: reconnect now instead of waiting. */
  nudge() {
    if (this.closed || this.ws) return;
    clearTimeout(this.timer);
    this.open();
  }

  close() {
    this.closed = true;
    clearTimeout(this.timer);
    clearInterval(this.ping);
    this.ws?.close(1000, 'bye');
  }
}
