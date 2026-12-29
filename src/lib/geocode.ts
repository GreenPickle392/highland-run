import type { Lang } from '../types';

/** The nearest town for a point, from Photon (OpenStreetMap, free, no key). Null when offline or nothing found. */
export async function nearestTown(lat: number, lon: number, lang: Lang): Promise<string | null> {
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&lang=${lang}`);
    if (!r.ok) return null;
    const j = (await r.json()) as { features?: { properties?: Record<string, string | undefined> }[] };
    const p = j.features?.[0]?.properties;
    if (!p) return null;
    return p.city ?? p.town ?? p.village ?? p.locality ?? p.district ?? p.county ?? p.name ?? null;
  } catch {
    return null;
  }
}
