import { useState } from 'react';
import type { QuestTag } from '../types';

/** What the map shows. Saved in this browser only: everyone tinkers with their own view. */
export interface MapFilter {
  main: boolean;
  side: boolean;
  idea: boolean;
  skipped: boolean;
  challenges: boolean;
  /** Routes of the other days (the selected day is always drawn) */
  routes: boolean;
  /** Only places of this kind; 'all' shows every place */
  tag: QuestTag | 'all';
  /** A name flag next to every place and stop (the "Names" button on the map) */
  names: boolean;
}

export const DEFAULT_FILTER: MapFilter = { main: true, side: true, idea: true, skipped: false, challenges: false, routes: true, tag: 'all', names: false };

const KEY = 'highland-run.map-filter';

function load(): MapFilter {
  try {
    return { ...DEFAULT_FILTER, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<MapFilter>) };
  } catch {
    return DEFAULT_FILTER;
  }
}

export function useMapFilter(): [MapFilter, (f: MapFilter) => void] {
  const [filter, setState] = useState<MapFilter>(load);
  const set = (f: MapFilter) => {
    setState(f);
    try {
      localStorage.setItem(KEY, JSON.stringify(f));
    } catch {
      /* private mode: the filter just is not remembered */
    }
  };
  return [filter, set];
}

