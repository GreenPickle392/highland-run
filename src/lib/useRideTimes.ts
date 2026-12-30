import { useEffect, useState } from 'react';
import { PACE, rideMatrix, segmentKey } from './routing';

type Pt = { lat: number; lon: number };
type Matrix = (number | null)[][];

const cache = new Map<string, Matrix>();

/**
 * Riding minutes at the group's pace from each source to each target: null while they load (or when the route
 * servers cannot be reached), and null cells where no road was found.
 */
export function useRideTimes(sources: Pt[], targets: Pt[]): Matrix | null {
  const key = sources.length && targets.length ? segmentKey(sources) + '|' + segmentKey(targets) : '';
  const [got, setGot] = useState<{ key: string; m: Matrix } | null>(null);
  useEffect(() => {
    if (!key || cache.has(key)) return;
    const ctl = new AbortController();
    // Typing an address or voting changes nothing here; wait a moment so quick changes ask the server once.
    const timer = setTimeout(() => {
      rideMatrix(sources, targets, ctl.signal)
        .then((m) => {
          const paced = m.map((row) => row.map((v) => (v === null ? null : v * PACE)));
          if (paced.some((row) => row.some((v) => v !== null))) cache.set(key, paced);
          setGot({ key, m: paced });
        })
        .catch(() => {});
    }, 400);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
    // The key stands for the points.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!key) return null;
  return cache.get(key) ?? (got?.key === key ? got.m : null);
}
