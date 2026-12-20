// The user's review states: one in-memory copy shared by all screens, saved on the device
// after every answer. Before an account exists, progress lives here (PRODUCT.md §4).
import { useEffect, useSyncExternalStore } from 'react';

import { grade, reviewOf, type ReviewState, type ReviewStates } from './scheduler';
import type { QuestionResult } from './session';
import { getJSON, removeKey, setJSON } from './storage';

export const REVIEWS_KEY = 'reviews.v1';

export type ReviewsSnapshot = {
  states: ReviewStates;
  /** False until the saved states have been read from the device. */
  loaded: boolean;
};

const EMPTY: ReviewsSnapshot = { states: {}, loaded: false };

let snapshot = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: ReviewsSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function isReviewState(value: unknown): value is ReviewState {
  if (typeof value !== 'object' || value === null) return false;
  const state = value as Record<string, unknown>;
  return (
    typeof state.box === 'number' &&
    [1, 2, 3, 4, 5].includes(state.box) &&
    typeof state.dueAt === 'string' &&
    !Number.isNaN(Date.parse(state.dueAt)) &&
    (state.lastResult === 'juste' || state.lastResult === 'a_revoir') &&
    typeof state.seenCount === 'number'
  );
}

/** Keeps only well-formed entries, so corrupted or outdated saved data cannot break the app. */
function sanitize(saved: unknown): ReviewStates {
  if (typeof saved !== 'object' || saved === null) return {};
  return Object.fromEntries(Object.entries(saved).filter(([, value]) => isReviewState(value)));
}

export function getReviews(): ReviewsSnapshot {
  return snapshot;
}

/** Reads the saved states from the device, once. Safe to call from every screen. */
export function loadReviews(): Promise<void> {
  loading ??= getJSON<unknown>(REVIEWS_KEY).then((saved) => {
    publish({ states: sanitize(saved), loaded: true });
  });
  return loading;
}

/** Grades an answer through the scheduler, then saves. Resolves to false if the save failed. */
export async function recordReview(
  questionId: string,
  result: QuestionResult,
  now: Date,
): Promise<boolean> {
  // Never write before the saved states are in memory: it would overwrite them.
  await loadReviews();
  const states = {
    ...snapshot.states,
    [questionId]: grade(reviewOf(snapshot.states, questionId), result, now),
  };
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
