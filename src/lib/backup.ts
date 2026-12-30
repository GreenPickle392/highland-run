import type { Trip } from '../types';
import { download } from './links';

/** When this device last downloaded a backup (the reminder on the start page). */
const KEY = 'highland-run.backup-at';

export function downloadBackup(trip: Trip) {
  download(`highland-run-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(trip, null, 2), 'application/json');
  try {
    localStorage.setItem(KEY, new Date().toISOString());
  } catch {
    /* private mode: no reminder then */
  }
}

/** Days since this device's last backup (null: never), and whether the plan changed since. */
export function backupState(trip: Trip, now = Date.now()): { days: number | null; changed: boolean } {
  const at = localStorage.getItem(KEY);
  if (!at) return { days: null, changed: true };
  return { days: Math.floor((now - Date.parse(at)) / 86400000), changed: trip.updatedAt > at };
}

/** Remind after two weeks with changes, or when this device never made one. */
export const BACKUP_DAYS = 14;
