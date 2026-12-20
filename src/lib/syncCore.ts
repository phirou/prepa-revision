// Progress sync, the rules. Pure functions only: no storage, no network, no clock.
// The engine that applies them is sync.ts.
import type { ActivityDay, ActivityLog } from './progress';
import type { Box, ReviewState } from './scheduler';

/** A review state as saved on the device: the scheduler's state + when it was last changed. */
export type SyncedReview = ReviewState & {
  /** ISO date-time of the answer that produced this state. Sync rule: the latest wins. */
  updatedAt: string;
};

export type SyncedReviews = Record<string, SyncedReview>;

/** A row of the `reviews` table, minus user_id (see supabase/migrations). */
export type RemoteReview = {
  question_id: string;
  box: number;
  due_at: string;
  /** true = "juste", false = "à revoir". */
  last_result: boolean;
  seen_count: number;
  updated_at: string;
};

function isDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isBox(value: unknown): value is Box {
  return typeof value === 'number' && [1, 2, 3, 4, 5].includes(value);
}

/**
 * Reads whatever was saved on the device into the current format.
 * - Malformed entries are dropped, so corrupted data cannot break the app.
 * - Entries saved before sync existed have no `updatedAt`: they keep their box, due date and
 *   counters untouched and get `updatedAt = now`. `migrated` says whether that happened.
 */
export function migrateSaved(
  saved: unknown,
  now: Date,
): { states: SyncedReviews; migrated: boolean } {
  const states: SyncedReviews = {};
  let migrated = false;
  if (typeof saved !== 'object' || saved === null) return { states, migrated };

  for (const [id, value] of Object.entries(saved)) {
    if (typeof value !== 'object' || value === null) continue;
    const { box, dueAt, lastResult, seenCount, updatedAt } = value as Record<string, unknown>;
    if (!isBox(box) || !isDate(dueAt) || typeof seenCount !== 'number') continue;
    if (lastResult !== 'juste' && lastResult !== 'a_revoir') continue;
    const dated = isDate(updatedAt);
    if (!dated) migrated = true;
    states[id] = {
      box,
      dueAt,
      lastResult,
      seenCount,
      updatedAt: dated ? updatedAt : now.toISOString(),
    };
  }
  return { states, migrated };
}

export function toRemote(questionId: string, review: SyncedReview): RemoteReview {
  return {
    question_id: questionId,
    box: review.box,
    due_at: review.dueAt,
    last_result: review.lastResult === 'juste',
    seen_count: review.seenCount,
    updated_at: review.updatedAt,
  };
}

/** A server row as a local state, or null if the row is not usable. */
export function fromRemote(row: RemoteReview): SyncedReview | null {
  if (!isBox(row.box) || !isDate(row.due_at) || !isDate(row.updated_at)) return null;
  if (typeof row.seen_count !== 'number' || typeof row.last_result !== 'boolean') return null;
  return {
    box: row.box,
    // Postgres writes dates its own way ("+00:00"): back to the format the app writes.
    dueAt: new Date(row.due_at).toISOString(),
    lastResult: row.last_result ? 'juste' : 'a_revoir',
    seenCount: row.seen_count,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export type MergeResult = {
  /** The states after the merge. */
  merged: SyncedReviews;
  /** Questions where the device is ahead (or the server has nothing): to upload. */
  toPush: string[];
  /** Questions where the server was ahead (or the device had nothing): taken from it. */
  pulled: string[];
};

/**
 * Merges the device's states with the server's, question by question: the record with the
 * latest `updatedAt` wins, whole. On a tie nothing moves.
 */
export function mergeReviews(local: SyncedReviews, remoteRows: RemoteReview[]): MergeResult {
  const merged: SyncedReviews = { ...local };
  const pulled: string[] = [];
  const onServer = new Set<string>();
  const toPush: string[] = [];

  for (const row of remoteRows) {
    const remote = fromRemote(row);
    if (!remote) continue;
    const id = row.question_id;
    onServer.add(id);
    const mine = Object.hasOwn(local, id) ? local[id] : undefined;
    if (!mine || Date.parse(remote.updatedAt) > Date.parse(mine.updatedAt)) {
      merged[id] = remote;
      pulled.push(id);
    } else if (Date.parse(mine.updatedAt) > Date.parse(remote.updatedAt)) {
      toPush.push(id);
    }
  }
  for (const id of Object.keys(local)) {
    if (!onServer.has(id)) toPush.push(id);
  }
  return { merged, toPush, pulled };
}

/** Splits a list into batches of at most `size`. */
export function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) batches.push(items.slice(i, i + size));
  return batches;
}

// ------------------------------------------------------------------------------------------
// The activity log (one entry per day: see progress.ts)
// ------------------------------------------------------------------------------------------

/** A row of the `activity_days` table, minus user_id (see supabase/migrations). */
export type RemoteActivityDay = {
  /** "YYYY-MM-DD". */
  day: string;
  answers: number;
  correct: number;
  updated_at: string;
};

export function activityToRemote(entry: ActivityDay): RemoteActivityDay {
  return {
    day: entry.day,
    answers: entry.answers,
    correct: entry.correct,
    updated_at: entry.updatedAt,
  };
}

/** A server row as a local entry, or null if the row is not usable. */
export function activityFromRemote(row: RemoteActivityDay): ActivityDay | null {
  const isCount = (value: unknown) =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0;
  if (typeof row.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.day)) return null;
  if (!isCount(row.answers) || !isCount(row.correct) || row.correct > row.answers) return null;
  if (!isDate(row.updated_at)) return null;
  return {
    day: row.day,
    answers: row.answers,
    correct: row.correct,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/**
 * Two versions of the same day, merged: the larger count of answers, the larger count of
 * correct answers, the later date. Counts only ever grow, so applying it twice, or in the
 * other order, gives the same result: two devices always end up agreeing.
 * (Answers given the same day on two devices are not added up: the larger count is kept.)
 */
export function mergeDay(a: ActivityDay, b: ActivityDay): ActivityDay {
  return {
    day: a.day,
    answers: Math.max(a.answers, b.answers),
    correct: Math.max(a.correct, b.correct),
    updatedAt: Date.parse(b.updatedAt) > Date.parse(a.updatedAt) ? b.updatedAt : a.updatedAt,
  };
}

function sameCounts(a: ActivityDay, b: ActivityDay): boolean {
  return a.answers === b.answers && a.correct === b.correct;
}

export type ActivityMergeResult = {
  /** The log after the merge. */
  merged: ActivityLog;
  /** Days where the server is behind the merged value (or has nothing): to upload. */
  toPush: string[];
  /** Days where the device was behind the merged value (or had nothing): to save locally. */
  pulled: string[];
};

/** Merges the device's log with the server's, day by day (see mergeDay). */
export function mergeActivity(
  local: ActivityLog,
  remoteRows: RemoteActivityDay[],
): ActivityMergeResult {
  const merged: ActivityLog = { ...local };
  const toPush: string[] = [];
  const pulled: string[] = [];
  const onServer = new Set<string>();

  for (const row of remoteRows) {
    const remote = activityFromRemote(row);
    if (!remote) continue;
    onServer.add(remote.day);
    const mine = Object.hasOwn(local, remote.day) ? local[remote.day] : undefined;
    const both = mine ? mergeDay(mine, remote) : remote;
    merged[remote.day] = both;
    if (!mine || !sameCounts(mine, both)) pulled.push(remote.day);
    if (!sameCounts(remote, both)) toPush.push(remote.day);
  }
  for (const day of Object.keys(local)) {
    if (!onServer.has(day)) toPush.push(day);
  }
  return { merged, toPush, pulled };
}
