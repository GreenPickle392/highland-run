import { useEffect, useSyncExternalStore } from 'react';
import type { Lang } from '../types';
import { inScotland } from './plan';

/**
 * Photos, short descriptions and a live search for sights, from Wikipedia (free, no key, CORS with origin=*).
 * Lookups are batched (one request for up to 40 places) and cached in this browser for two weeks,
 * so the crew's browsers ask Wikipedia rarely. Only article titles and search words are sent.
 */

export interface WikiInfo {
  /** The reference as stored on a place: "en:Title" */
  ref: string;
  lang: Lang;
  title: string;
  thumb?: string;
  /** File name of the photo, for the credit link (author and licence are on the file page) */
  file?: string;
  desc?: string;
  url: string;
  /** Title of the same article in the other language */
  other?: string;
}

export interface WikiHit extends WikiInfo {
  lat: number;
  lon: number;
  extract?: string;
}

interface Page {
  title: string;
  missing?: boolean;
  index?: number;
  thumbnail?: { source: string };
  pageimage?: string;
  description?: string;
  extract?: string;
  fullurl?: string;
  coordinates?: { lat: number; lon: number }[];
  langlinks?: { lang: string; title: string }[];
}

interface QueryResult {
  query?: { pages?: Page[]; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] };
}

const KEY = 'highland-run.wiki.v2';
const TTL = 14 * 86400000;
type Entry = { i: WikiInfo | null; at: number };

function load(): Record<string, Entry> {
  try {
    localStorage.removeItem('highland-run.wiki.v1');
    const c = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Entry>;
    const now = Date.now();
    for (const k of Object.keys(c)) if (!c[k] || now - c[k].at > TTL) delete c[k];
    return c;
  } catch {
    return {};
  }
}

let cache: Record<string, Entry> = typeof localStorage === 'undefined' ? {} : load();
let version = 0;
const listeners = new Set<() => void>();
const queued = new Set<string>();
const inflight = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let pausedUntil = 0;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage full: the cache just stays in memory */
  }
}

function emit() {
  version++;
  listeners.forEach((l) => l());
}

export function parseRef(ref: string): { lang: Lang; title: string } {
  const m = ref.match(/^(en|de):(.+)$/);
  return m ? { lang: m[1] as Lang, title: m[2] } : { lang: 'en', title: ref };
}

function api(lang: Lang, params: Record<string, string>): string {
  const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', ...params });
  return `https://${lang}.wikipedia.org/w/api.php?${q}`;
}

const other = (lang: Lang): Lang => (lang === 'en' ? 'de' : 'en');

/**
 * A few articles lead with a flag, a map or an unrelated picture. Their photo comes from a
 * neighbouring article instead; the Wikipedia link still goes to the place's own article.
 */
const BETTER_PHOTO: Record<string, string> = {
  'en:Isle of Skye': 'en:Cuillin',
  'de:Skye': 'en:Cuillin',
  'de:Isle of Skye': 'en:Cuillin',
  'en:Glen Coe': 'de:Glen Coe',
  'en:Neist Point': 'en:Neist Point Lighthouse',
  'en:Rest and Be Thankful': 'en:Glen Croe',
  'en:A83 road': 'en:Glen Croe',
};

/** The article whose photo shows a place. */
export const photoRef = (ref?: string): string | undefined => (ref ? (BETTER_PHOTO[ref] ?? ref) : undefined);

/** Drawings, maps, flags and logos are no photo of a place. */
const notAPhoto = (file: string) => /\.svg$|map|karte|location|flag|flagge|logo|coat_of_arms|wappen/i.test(file);

function toInfo(ref: string, lang: Lang, p: Page): WikiInfo {
  const photo = p.thumbnail && p.pageimage && !notAPhoto(p.pageimage);
  return {
    ref,
    lang,
    title: p.title,
    ...(photo ? { thumb: p.thumbnail!.source, file: p.pageimage } : {}),
    ...(p.description ? { desc: p.description } : {}),
    url: p.fullurl ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
    ...(p.langlinks?.[0] ? { other: p.langlinks[0].title } : {}),
  };
}

/** Undefined while loading, null when Wikipedia has no such article. */
export function getWiki(ref?: string): WikiInfo | null | undefined {
  if (!ref) return null;
  return cache[ref]?.i;
}

export function requestWiki(refs: string[]) {
  for (const r of refs) if (r && !(r in cache) && !inflight.has(r)) queued.add(r);
  if (queued.size && !timer) timer = setTimeout(flush, 40);
}

async function flush() {
  timer = null;
  if (Date.now() < pausedUntil) {
    timer = setTimeout(flush, pausedUntil - Date.now());
    return;
  }
  const all = [...queued];
  queued.clear();
  const byLang: Partial<Record<Lang, string[]>> = {};
  for (const r of all) {
    (byLang[parseRef(r).lang] ??= []).push(r);
    inflight.add(r);
  }
  for (const lang of Object.keys(byLang) as Lang[]) {
    const refs = byLang[lang]!;
    for (let i = 0; i < refs.length; i += 40) await fetchBatch(lang, refs.slice(i, i + 40));
  }
}

/** Follows Wikipedia's spelling fixes and redirects from a requested title to the article's title. */
function resolveTitle(j: QueryResult, title: string): string {
  let t = j.query?.normalized?.find((n) => n.from === title)?.to ?? title;
  t = j.query?.redirects?.find((r) => r.from === t)?.to ?? t;
  return t;
}

async function fetchBatch(lang: Lang, refs: string[]) {
  const titles = refs.map((r) => parseRef(r).title);
  const url = api(lang, {
    redirects: '1',
    prop: 'pageimages|description|langlinks|info',
    inprop: 'url',
    piprop: 'thumbnail|name',
    pithumbsize: '480',
    pilimit: 'max',
    lllang: other(lang),
    lllimit: 'max',
    titles: titles.join('|'),
  });
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as QueryResult;
    const byTitle = new Map((j.query?.pages ?? []).map((p) => [p.title, p]));
    const now = Date.now();
    refs.forEach((ref, i) => {
      const p = byTitle.get(resolveTitle(j, titles[i]));
      cache[ref] = { i: p && !p.missing ? toInfo(ref, lang, p) : null, at: now };
    });
    save();
  } catch {
    // Offline or rate-limited: try again in a minute, places show their drawing meanwhile.
    pausedUntil = Date.now() + 60000;
    refs.forEach((r) => queued.add(r));
    if (!timer) timer = setTimeout(flush, 60000);
  } finally {
    refs.forEach((r) => inflight.delete(r));
    emit();
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Wikipedia info for one place; loads it (batched with the others on screen) when needed. */
export function useWiki(ref?: string): WikiInfo | null | undefined {
  useSyncExternalStore(subscribe, () => version);
  useEffect(() => {
    if (ref) requestWiki([ref]);
  }, [ref]);
  return getWiki(ref);
}

/** Link to the article in the reader's language when there is one. */
export function articleUrl(info: WikiInfo, lang: Lang): string {
  if (info.lang === lang || !info.other) return info.url;
  return `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(info.other.replace(/ /g, '_'))}`;
}

/** The photo's file page, which names the author and the licence. */
export function photoCreditUrl(info: WikiInfo): string | undefined {
  return info.file ? `https://${info.lang}.wikipedia.org/wiki/File:${encodeURIComponent(info.file)}` : undefined;
}

export interface SearchArea {
  lat: number;
  lon: number;
  km: number;
}

const searchCache = new Map<string, WikiHit[]>();

async function searchOne(q: string, lang: Lang, area: SearchArea, signal?: AbortSignal): Promise<WikiHit[]> {
  const url = api(lang, {
    generator: 'search',
    gsrsearch: `${q} nearcoord:${Math.round(area.km)}km,${area.lat.toFixed(4)},${area.lon.toFixed(4)}`,
    gsrlimit: '16',
    gsrnamespace: '0',
    redirects: '1',
    prop: 'pageimages|description|coordinates|extracts|info|langlinks',
    inprop: 'url',
    piprop: 'thumbnail|name',
    pithumbsize: '480',
    pilimit: 'max',
    colimit: 'max',
    exintro: '1',
    explaintext: '1',
    exsentences: '2',
    exlimit: 'max',
    lllang: other(lang),
    lllimit: 'max',
  });
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(String(r.status));
  const j = (await r.json()) as QueryResult;
  const now = Date.now();
  return (j.query?.pages ?? [])
    // Only places in Scotland: no England on this trip.
    .filter((p) => p.coordinates?.length && inScotland(p.coordinates[0]))
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => {
      const ref = `${lang}:${p.title}`;
      const info = toInfo(ref, lang, p);
      // Saving a hit as a place needs no second lookup for its photo.
      cache[ref] = { i: info, at: now };
      return { ...info, lat: p.coordinates![0].lat, lon: p.coordinates![0].lon, ...(p.extract ? { extract: p.extract } : {}) };
    });
}

/**
 * Sights matching the words, within the area. In German, English results fill up a short list
 * (the English Wikipedia knows many more small Scottish places).
 */
export async function searchWiki(q: string, lang: Lang, area: SearchArea, signal?: AbortSignal): Promise<WikiHit[]> {
  const key = [q.trim().toLowerCase(), lang, area.lat.toFixed(2), area.lon.toFixed(2), Math.round(area.km)].join('|');
  const hit = searchCache.get(key);
  if (hit) return hit;
  let hits = await searchOne(q.trim(), lang, area, signal);
  if (lang === 'de' && hits.length < 6) {
    const en = await searchOne(q.trim(), 'en', area, signal);
    const near = (a: WikiHit, b: WikiHit) => Math.abs(a.lat - b.lat) < 0.003 && Math.abs(a.lon - b.lon) < 0.005;
    hits = [...hits, ...en.filter((e) => !hits.some((h) => h.other === e.title || near(h, e)))];
  }
  save();
  emit();
  searchCache.set(key, hits);
  return hits;
}
