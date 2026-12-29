import { DurableObject } from 'cloudflare:workers';

/**
 * The shared trip on Cloudflare: the site's files are served as static assets, and every trip is one Durable Object
 * with its own small SQLite database (the plan as JSON, every saved version, and the hash of the secret).
 *
 * A trip is opened with a key "<id>.<secret>" that travels in the link's #fragment, so it never reaches a server
 * log when someone opens the link. The id picks the Durable Object; the secret is checked inside it.
 *
 *   POST /api/trips          { code, trip, by }           creates a trip (needs the creation code)
 *   GET  /api/trip                                         { rev, trip }
 *   PUT  /api/trip           { baseRev, trip, by, label }  { rev } or 409 { rev, trip } if someone saved first
 *   GET  /api/trip/history                                 { revs: [{ rev, ts, by, label, restorable }] }
 *   POST /api/trip/restore   { rev, by }                   { rev }: an old version becomes the newest
 *   POST /api/trip/rotate                                  { secret }: a new link; the old one stops working
 *   GET  /api/ws?id=…        WebSocket; first message { type: "hello", secret, rev }, then live { type: "state" }
 * Every /api/trip request carries "Authorization: Bearer <id>.<secret>".
 */

export interface Env {
  TRIPS: DurableObjectNamespace<TripRoom>;
  /** Needed to create a trip, so strangers cannot fill the free plan. Set with `wrangler secret put CREATE_CODE`. */
  CREATE_CODE?: string;
}

const MAX_DOC = 1_500_000; // characters; a planned trip is about 70 000
const KEEP_RECENT = 100; // versions kept in full; older ones keep one per day
const ID_RE = /^[A-Za-z0-9]{16,40}$/;
const SECRET_RE = /^[A-Za-z0-9]{20,64}$/;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Random letters and digits (unbiased: bytes ≥ 248 are thrown away). */
function randomToken(length: number): string {
  let out = '';
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < 248 && out.length < length) out += ALPHABET[b % 62];
    }
  }
  return out;
}

async function sha256(text: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Compares two strings without leaking where they differ (both are hashed first, so the lengths match). */
async function sameSecret(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  return crypto.subtle.timingSafeEqual(x, y);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}

class BadRequest extends Error {}

async function readJson(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > MAX_DOC + 10_000) throw new BadRequest('too large');
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequest('not an object');
    return body;
  } catch {
    throw new BadRequest('bad json');
  }
}

/** The plan is stored as it comes; the site checks and upgrades it. Here only: an object, not too big. */
function docText(trip: unknown): string {
  if (!trip || typeof trip !== 'object' || Array.isArray(trip)) throw new BadRequest('trip must be an object');
  const text = JSON.stringify(trip);
  if (text.length > MAX_DOC) throw new BadRequest('trip too large');
  return text;
}

const shortText = (x: unknown, max: number): string | null => (typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : null);

function bearer(req: Request): { id: string; secret: string } | null {
  const m = /^Bearer ([A-Za-z0-9]+)\.([A-Za-z0-9]+)$/.exec(req.headers.get('authorization') ?? '');
  if (!m || !ID_RE.test(m[1]) || !SECRET_RE.test(m[2])) return null;
  return { id: m[1], secret: m[2] };
}

type Result<T> = T | { error: 'notfound' } | { error: 'conflict'; rev: number; trip: unknown };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/api/ws') {
        const id = url.searchParams.get('id') ?? '';
        if (!ID_RE.test(id) || req.headers.get('upgrade') !== 'websocket') return json({ error: 'bad request' }, 400);
        return env.TRIPS.get(env.TRIPS.idFromName(id)).fetch(req);
      }

      if (url.pathname === '/api/trips' && req.method === 'POST') {
        const body = await readJson(req);
        if (!env.CREATE_CODE) return json({ error: 'creating trips is switched off' }, 403);
        if (typeof body.code !== 'string' || !(await sameSecret(body.code.trim(), env.CREATE_CODE))) return json({ error: 'wrong code' }, 403);
        const doc = docText(body.trip);
        const id = randomToken(16);
        const secret = randomToken(24);
        const rev = await env.TRIPS.get(env.TRIPS.idFromName(id)).init(hex(await sha256(secret)), doc, shortText(body.by, 40));
        return json({ id, secret, rev }, 201);
      }

      if (url.pathname.startsWith('/api/trip')) {
        const key = bearer(req);
        if (!key) return json({ error: 'not found' }, 404);
        const room = env.TRIPS.get(env.TRIPS.idFromName(key.id));
        const route = `${req.method} ${url.pathname}`;
        let r: Result<unknown>;
        if (route === 'GET /api/trip') r = await room.load(key.secret);
        else if (route === 'PUT /api/trip') {
          const b = await readJson(req);
          if (typeof b.baseRev !== 'number') throw new BadRequest('baseRev missing');
          r = await room.save(key.secret, b.baseRev, docText(b.trip), shortText(b.by, 40), shortText(b.label, 200));
        } else if (route === 'GET /api/trip/history') r = await room.history(key.secret);
        else if (route === 'POST /api/trip/restore') {
          const b = await readJson(req);
          if (typeof b.rev !== 'number') throw new BadRequest('rev missing');
          r = await room.restore(key.secret, b.rev, shortText(b.by, 40));
        } else if (route === 'POST /api/trip/rotate') {
          const secret = randomToken(24);
          r = await room.rotate(key.secret, hex(await sha256(secret)));
          if (!('error' in (r as object))) r = { secret };
        } else return json({ error: 'not found' }, 404);

        if (r && typeof r === 'object' && 'error' in r) {
          const e = r as { error: string; rev?: number; trip?: unknown };
          if (e.error === 'conflict') return json({ rev: e.rev, trip: e.trip }, 409);
          return json({ error: 'not found' }, 404);
        }
        return json(r);
      }
      return json({ error: 'not found' }, 404);
    } catch (e) {
      if (e instanceof BadRequest) return json({ error: e.message }, 400);
      console.error(e);
      return json({ error: 'server error' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;

interface Current {
  rev: number;
  trip: unknown;
  ts: number;
  by: string | null;
  label: string | null;
}

/** One trip. Every save checks that it builds on the newest version, so no one overwrites someone else's change. */
export class TripRoom extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keeps connections alive without waking the object up.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /** Tables exist only once a trip was created: a request with an unknown id stores nothing. */
  private ready(): boolean {
    return this.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").toArray().length > 0;
  }

  private async allowed(secret: string): Promise<boolean> {
    if (!this.ready()) return false;
    const row = this.sql.exec<{ v: string }>("SELECT v FROM meta WHERE k = 'secret'").toArray()[0];
    return !!row && (await sameSecret(hex(await sha256(secret)), row.v));
  }

  private current(): Current {
    const row = this.sql.exec<{ rev: number; ts: number; by: string | null; label: string | null; doc: string }>('SELECT rev, ts, by, label, doc FROM revs ORDER BY rev DESC LIMIT 1').one();
    return { rev: row.rev, ts: row.ts, by: row.by, label: row.label, trip: JSON.parse(row.doc) };
  }

  private add(doc: string, by: string | null, label: string | null): number {
    const rev = this.sql.exec<{ rev: number }>('SELECT COALESCE(MAX(rev), 0) + 1 AS rev FROM revs').one().rev;
    this.sql.exec('INSERT INTO revs (rev, ts, by, label, doc) VALUES (?, ?, ?, ?, ?)', rev, Date.now(), by, label, doc);
    // Older versions keep their entry in the history, but only the last one of each day keeps its content.
    this.sql.exec(
      `UPDATE revs SET doc = NULL WHERE doc IS NOT NULL AND rev <= ? AND rev NOT IN (
         SELECT MAX(rev) FROM revs GROUP BY date(ts / 1000, 'unixepoch'))`,
      rev - KEEP_RECENT,
    );
    return rev;
  }

  private broadcast(message: unknown) {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      if ((ws.deserializeAttachment() as { ok?: boolean } | null)?.ok) {
        try {
          ws.send(text);
        } catch {
          /* closed meanwhile */
        }
      }
    }
  }

  async init(secretHash: string, doc: string, by: string | null): Promise<number> {
    if (this.ready()) throw new Error('trip exists');
    this.sql.exec(`CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE revs (rev INTEGER PRIMARY KEY, ts INTEGER NOT NULL, by TEXT, label TEXT, doc TEXT);`);
    this.sql.exec("INSERT INTO meta (k, v) VALUES ('secret', ?), ('created', ?)", secretHash, String(Date.now()));
    return this.add(doc, by, 'created');
  }

  async load(secret: string): Promise<Result<{ rev: number; trip: unknown }>> {
    if (!(await this.allowed(secret))) return { error: 'notfound' };
    const c = this.current();
    return { rev: c.rev, trip: c.trip };
  }

  async save(secret: string, baseRev: number, doc: string, by: string | null, label: string | null): Promise<Result<{ rev: number }>> {
    if (!(await this.allowed(secret))) return { error: 'notfound' };
    const c = this.current();
    if (baseRev !== c.rev) return { error: 'conflict', rev: c.rev, trip: c.trip };
    const rev = this.add(doc, by, label);
    this.broadcast({ type: 'state', rev, trip: JSON.parse(doc), by, label });
    return { rev };
  }

  async history(secret: string): Promise<Result<{ revs: { rev: number; ts: number; by: string | null; label: string | null; restorable: boolean }[] }>> {
    if (!(await this.allowed(secret))) return { error: 'notfound' };
    const revs = this.sql
      .exec<{ rev: number; ts: number; by: string | null; label: string | null; restorable: number }>('SELECT rev, ts, by, label, doc IS NOT NULL AS restorable FROM revs ORDER BY rev DESC LIMIT 300')
      .toArray()
      .map((r) => ({ ...r, restorable: !!r.restorable }));
    return { revs };
  }

  async restore(secret: string, rev: number, by: string | null): Promise<Result<{ rev: number }>> {
    if (!(await this.allowed(secret))) return { error: 'notfound' };
    const row = this.sql.exec<{ doc: string | null }>('SELECT doc FROM revs WHERE rev = ?', rev).toArray()[0];
    if (!row?.doc) return { error: 'notfound' };
    const next = this.add(row.doc, by, `restore:${rev}`);
    this.broadcast({ type: 'state', rev: next, trip: JSON.parse(row.doc), by, label: `restore:${rev}` });
    return { rev: next };
  }

  /** A new secret: the old link stops working, and everyone connected with it is disconnected. */
  async rotate(secret: string, newHash: string): Promise<Result<{ ok: true }>> {
    if (!(await this.allowed(secret))) return { error: 'notfound' };
    this.sql.exec("UPDATE meta SET v = ? WHERE k = 'secret'", newHash);
    for (const ws of this.ctx.getWebSockets()) ws.close(4001, 'new link');
    return { ok: true };
  }

  /** WebSocket for live updates. The socket only receives changes after a correct hello. */
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('upgrade') !== 'websocket' || !this.ready()) return new Response(null, { status: 404 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ ok: false });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > 1000) return ws.close(1003, 'bad message');
    let m: { type?: string; secret?: unknown; rev?: unknown };
    try {
      m = JSON.parse(message);
    } catch {
      return ws.close(1003, 'bad message');
    }
    if (m.type !== 'hello') return;
    if (typeof m.secret !== 'string' || !(await this.allowed(m.secret))) return ws.close(4001, 'not allowed');
    ws.serializeAttachment({ ok: true });
    const c = this.current();
    ws.send(JSON.stringify(c.rev === m.rev ? { type: 'hi', rev: c.rev } : { type: 'state', rev: c.rev, trip: c.trip, by: c.by, label: c.label }));
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 ? 1000 : code, 'bye');
    } catch {
      /* already closed */
    }
  }
}
