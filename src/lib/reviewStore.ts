// The user's review states: one in-memory copy shared by all screens, saved on the device
// after every answer. The device is always written first; with an account, sync.ts then
// copies the changes to Supabase in the background (PRODUCT.md §4).
import { useEffect, useSyncExternalStore } from 'react';

import { recordActivity, resetActivityStore } from './activityStore';
import { grade, reviewOf } from './scheduler';
import type { QuestionResult } from './session';
import { getJSON, removeKey, setJSON } from './storage';
import { migrateSaved, type SyncedReviews } from './syncCore';

export const REVIEWS_KEY = 'reviews.v1';

export type ReviewsSnapshot = {
  states: SyncedReviews;
  /** False until the saved states have been read from the device. */
  loaded: boolean;
};

const EMPTY: ReviewsSnapshot = { states: {}, loaded: false };

let snapshot = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const answerListeners = new Set<(questionId: string) => void>();

function publish(next: ReviewsSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export function getReviews(): ReviewsSnapshot {
  return snapshot;
}

/**
 * Reads the saved states from the device, once. Safe to call from every screen.
 * States saved by an older version of the app are brought to the current format, and saved
 * back, without losing anything (see migrateSaved).
 */
export function loadReviews(): Promise<void> {
  loading ??= getJSON<unknown>(REVIEWS_KEY).then(async (saved) => {
    const { states, migrated } = migrateSaved(saved, new Date());
    publish({ states, loaded: true });
    if (migrated) await setJSON(REVIEWS_KEY, states);
  });
  return loading;
}

/**
 * Grades an answer through the scheduler, saves it, and counts it in the activity log.
 * Resolves to false if a save failed.
 */
export async function recordReview(
  questionId: string,
  result: QuestionResult,
  now: Date,
): Promise<boolean> {
  // Never write before the saved states are in memory: it would overwrite them.
  await loadReviews();
  const states = {
    ...snapshot.states,
    [questionId]: {
      ...grade(reviewOf(snapshot.states, questionId), result, now),
      updatedAt: now.toISOString(),
    },
  };
  publish({ states, loaded: true });
  const saved = await setJSON(REVIEWS_KEY, states);
  // The same answer, counted in the day's activity (XP, streak: see progress.ts).
  const counted = await recordActivity(result, now);
  answerListeners.forEach((listener) => listener(questionId));
  return saved && counted;
}

/** Calls `listener` after each answer is saved on the device. Returns the unsubscribe function. */
export function onReviewRecorded(listener: (questionId: string) => void): () => void {
  answerListeners.add(listener);
  return () => {
    answerListeners.delete(listener);
  };
}

/**
 * Replaces the states with `change(current)` and saves. For sync: `change` runs on the
 * states as they are right now, so an answer given a moment ago is never lost.
 */
export async function updateReviews(
  change: (current: SyncedReviews) => SyncedReviews,
): Promise<boolean> {
  await loadReviews();
  const states = change(snapshot.states);
  publish({ states, loaded: true });
  return setJSON(REVIEWS_KEY, states);
}

/** Erases all progress, in memory and on the device (sign-out or account deletion). */
export async function clearReviews(): Promise<boolean> {
  // Let a load in flight finish first, or it would bring the erased states back.
  await loadReviews();
  publish({ states: {}, loaded: true });
  return removeKey(REVIEWS_KEY);
}

/** Forgets the in-memory copy, as an app restart does. Saved data is untouched. For tests. */
export function resetReviewStore() {
  snapshot = EMPTY;
  loading = null;
  // An app restart forgets the activity log in memory too.
  resetActivityStore();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The review states, live. `loaded` turns true once the device storage has been read. */
export function useReviews(): ReviewsSnapshot {
  useEffect(() => {
    void loadReviews();
  }, []);
  return useSyncExternalStore(subscribe, getReviews, () => EMPTY);
}
