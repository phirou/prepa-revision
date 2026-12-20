// The activity log (one entry per day: answers given, how many right): one in-memory copy
// shared by all screens, saved on the device after every answer. XP, level, streak and badges
// are all computed from it (progress.ts). With an account, sync.ts copies it to Supabase.
import { useEffect, useSyncExternalStore } from 'react';

import { addAnswer, dayKey, readActivity, type ActivityLog } from './progress';
import type { QuestionResult } from './session';
import { getJSON, removeKey, setJSON } from './storage';

export const ACTIVITY_KEY = 'activity.v1';

export type ActivitySnapshot = {
  log: ActivityLog;
  /** False until the saved log has been read from the device. */
  loaded: boolean;
};

const EMPTY: ActivitySnapshot = { log: {}, loaded: false };

let snapshot = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const dayListeners = new Set<(day: string) => void>();

function publish(next: ActivitySnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export function getActivity(): ActivitySnapshot {
  return snapshot;
}

/** Reads the saved log from the device, once. Safe to call from every screen. */
export function loadActivity(): Promise<void> {
  loading ??= getJSON<unknown>(ACTIVITY_KEY).then((saved) => {
    publish({ log: readActivity(saved), loaded: true });
  });
  return loading;
}

/** Counts one answer on the day of `now`, then saves. Resolves to false if the save failed. */
export async function recordActivity(result: QuestionResult, now: Date): Promise<boolean> {
  // Never write before the saved log is in memory: it would overwrite it.
  await loadActivity();
  const log = addAnswer(snapshot.log, result, now);
  publish({ log, loaded: true });
  const saved = await setJSON(ACTIVITY_KEY, log);
  const day = dayKey(now);
  dayListeners.forEach((listener) => listener(day));
  return saved;
}

/** Calls `listener` with the day, after each answer is counted. Returns the unsubscribe function. */
export function onActivityRecorded(listener: (day: string) => void): () => void {
  dayListeners.add(listener);
  return () => {
    dayListeners.delete(listener);
  };
}

/**
 * Replaces the log with `change(current)` and saves. For sync: `change` runs on the log as
 * it is right now, so an answer counted a moment ago is never lost.
 */
export async function updateActivity(
  change: (current: ActivityLog) => ActivityLog,
): Promise<boolean> {
  await loadActivity();
  const log = change(snapshot.log);
  publish({ log, loaded: true });
  return setJSON(ACTIVITY_KEY, log);
}

/** Erases the log, in memory and on the device (sign-out or account deletion). */
export async function clearActivity(): Promise<boolean> {
  // Let a load in flight finish first, or it would bring the erased log back.
  await loadActivity();
  publish({ log: {}, loaded: true });
  return removeKey(ACTIVITY_KEY);
}

/** Forgets the in-memory copy, as an app restart does. Saved data is untouched. For tests. */
export function resetActivityStore() {
  snapshot = EMPTY;
  loading = null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The activity log, live. `loaded` turns true once the device storage has been read. */
export function useActivity(): ActivitySnapshot {
  useEffect(() => {
    void loadActivity();
  }, []);
  return useSyncExternalStore(subscribe, getActivity, () => EMPTY);
}
