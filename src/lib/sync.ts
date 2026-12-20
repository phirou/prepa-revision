// Progress sync, the engine. Offline-first: answers are always saved on the device first
// (reviewStore.ts); this file copies them to the signed-in user's account afterwards, in the
// background, and brings back what other devices did. The revision loop never waits for it.
//
// One sync = pull the account's rows, merge (syncCore.ts: latest answer wins, per question),
// save the result on the device, upload what the device has that is newer.
// A sync that fails changes nothing: the questions stay "pending" and the next trigger
// (an answer, app start, sign-in, back to foreground, back online) tries again.
import type { SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';

import { getAuth, isNetworkError, subscribeAuth } from './auth';
import {
  clearReviews,
  getReviews,
  loadReviews,
  onReviewRecorded,
  updateReviews,
} from './reviewStore';
import { getJSON, removeKey, setJSON } from './storage';
import { getSupabase } from './supabase';
import { chunk, mergeReviews, toRemote, type RemoteReview } from './syncCore';
import { subscribeWake } from './wake';

/** Ids of the questions changed on this device and not yet confirmed by the server. */
export const PENDING_KEY = 'sync.pending.v1';
/** Id of the account the progress on this device belongs to. Absent: nobody's (anonymous). */
export const OWNER_KEY = 'sync.owner.v1';

const BATCH_SIZE = 100;
const PAGE_SIZE = 1000;
/** Answers come in bursts: wait for a short pause before uploading. */
export const PUSH_DELAY_MS = 2000;

export type SyncStatus = {
  /** How many answers wait to be uploaded. */
  pending: number;
  syncing: boolean;
  /** The last attempt failed (offline, most of the time). */
  failed: boolean;
};

const IDLE: SyncStatus = { pending: 0, syncing: false, failed: false };

let status = IDLE;
let pending = new Set<string>();
let owner: string | null = null;
let loadingState: Promise<void> | null = null;
let running: Promise<boolean> | null = null;
let runAgain = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let stopListening: (() => void) | null = null;
const listeners = new Set<() => void>();

function setStatus(change: Partial<SyncStatus>) {
  const next = { ...status, ...change, pending: pending.size };
  if (
    next.pending === status.pending &&
    next.syncing === status.syncing &&
    next.failed === status.failed
  )
    return;
  status = next;
  listeners.forEach((listener) => listener());
}

function loadSyncState(): Promise<void> {
  loadingState ??= Promise.all([getJSON<unknown>(PENDING_KEY), getJSON<unknown>(OWNER_KEY)]).then(
    ([savedPending, savedOwner]) => {
      if (Array.isArray(savedPending)) {
        pending = new Set(savedPending.filter((id): id is string => typeof id === 'string'));
      }
      owner = typeof savedOwner === 'string' ? savedOwner : null;
      setStatus({});
    },
  );
  return loadingState;
}

async function savePending(): Promise<void> {
  setStatus({});
  await setJSON(PENDING_KEY, [...pending]);
}

// ------------------------------------------------------------------------------------------
// The server side, reduced to what a sync needs. RLS limits every call to the user's own rows.
// ------------------------------------------------------------------------------------------

async function pullAll(supabase: SupabaseClient): Promise<RemoteReview[]> {
  const rows: RemoteReview[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('reviews')
      .select('question_id, box, due_at, last_result, seen_count, updated_at')
      .order('question_id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as RemoteReview[]));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

async function pushBatch(
  supabase: SupabaseClient,
  userId: string,
  rows: RemoteReview[],
): Promise<void> {
  const { error } = await supabase.from('reviews').upsert(
    rows.map((row) => ({ ...row, user_id: userId })),
    { onConflict: 'user_id,question_id' },
  );
  if (error) throw error;
}

// ------------------------------------------------------------------------------------------
// One sync
// ------------------------------------------------------------------------------------------

/**
 * Makes sure the progress on this device may go to this account.
 * - Nobody's yet (made before signing in): it is kept, and all of it must be uploaded.
 * - Another account's (its session ended without a proper sign-out): it is erased first, so
 *   one person's progress never ends up in someone else's account.
 */
async function adoptLocalProgress(userId: string): Promise<void> {
  if (owner === userId) return;
  if (owner !== null) {
    await clearReviews();
    pending.clear();
  } else {
    Object.keys(getReviews().states).forEach((id) => pending.add(id));
  }
  owner = userId;
  await setJSON(OWNER_KEY, userId);
  await savePending();
}

async function runSync(): Promise<boolean> {
  const supabase = getSupabase();
  const userId = getAuth().userId;
  if (!supabase || !userId) return false;

  setStatus({ syncing: true });
  try {
    await Promise.all([loadReviews(), loadSyncState()]);
    await adoptLocalProgress(userId);

    const before = getReviews().states;
    const rows = await pullAll(supabase);
    // Signed out while waiting for the network: this device's data is no longer theirs.
    if (getAuth().userId !== userId) return false;

    const { merged, toPush, pulled } = mergeReviews(before, rows);
    if (pulled.length > 0) {
      await updateReviews((current) => {
        const next = { ...current };
        for (const id of pulled) {
          // Skip a question answered while the pull was in flight: that answer is newer.
          if (current[id] === before[id]) next[id] = merged[id];
        }
        return next;
      });
    }

    for (const batch of chunk(toPush, BATCH_SIZE)) {
      await pushBatch(
        supabase,
        userId,
        batch.map((id) => toRemote(id, before[id])),
      );
    }

    // Device and server now agree on everything, except what was answered meanwhile.
    const live = getReviews().states;
    pending = new Set(
      [...pending].filter((id) => live[id] && live[id].updatedAt !== merged[id]?.updatedAt),
    );
    setStatus({ failed: false });
    await savePending();
    return true;
  } catch (error) {
    if (!isNetworkError(error)) console.warn('sync: failed, will retry later', error);
    setStatus({ failed: true });
    return false;
  } finally {
    setStatus({ syncing: false });
  }
}

/**
 * Syncs now. Never throws; resolves to true if device and server agree at the end.
 * One sync runs at a time: a call made during a sync waits for it, and a fresh one follows.
 */
export function syncNow(): Promise<boolean> {
  if (running) {
    runAgain = true;
    return running;
  }
  running = runSync().finally(() => {
    running = null;
    if (runAgain) {
      runAgain = false;
      void syncNow();
    }
  });
  return running;
}

/** Uploads what is pending, for sign-out. Resolves to how many answers are still not uploaded. */
export async function flushPending(): Promise<number> {
  await syncNow();
  // An answer given during that sync is uploaded by the one that follows it.
  if (pending.size > 0 && !status.failed) await syncNow();
  return pending.size;
}

function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void syncNow();
  }, PUSH_DELAY_MS);
}

async function notePending(questionId: string): Promise<void> {
  await loadSyncState();
  // Without an account the answer simply stays on the device.
  if (!getAuth().userId) return;
  pending.add(questionId);
  await savePending();
  schedulePush();
}

/**
 * Starts the background sync. Call once when the app starts (safe to repeat).
 * Does nothing visible without an account: every trigger checks for a signed-in user.
 */
export function initSync() {
  if (stopListening) return;
  void loadSyncState();

  let lastUserId = getAuth().userId;
  const syncIfSignedIn = () => {
    if (getAuth().userId) void syncNow();
  };

  const stops = [
    onReviewRecorded((questionId) => void notePending(questionId)),
    // App start with a saved session, sign-in, and sign-up confirmed all land here.
    subscribeAuth(() => {
      const userId = getAuth().userId;
      if (userId && userId !== lastUserId) void syncNow();
      lastUserId = userId;
    }),
    subscribeWake(syncIfSignedIn),
  ];
  stopListening = () => stops.forEach((stop) => stop());
  syncIfSignedIn();
}

/** Forgets the sync state of this device: pending answers and whose progress it is. */
export async function clearSyncState(): Promise<void> {
  await loadSyncState();
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  pending = new Set();
  owner = null;
  setStatus({ failed: false });
  await Promise.all([removeKey(PENDING_KEY), removeKey(OWNER_KEY)]);
}

export function getSyncStatus(): SyncStatus {
  return status;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The sync status, live, for the account screen. */
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, getSyncStatus, () => IDLE);
}

/** "Synchronisé" / "En attente (X)", as shown on the account screen. */
export function syncLabel({ pending: count, syncing, failed }: SyncStatus): string {
  if (count > 0) return `En attente (${count})`;
  if (failed) return 'En attente (hors ligne)';
  return syncing ? 'Synchronisation…' : 'Synchronisé';
}

/** The warning shown before a sign-out that would lose answers. */
export function unsyncedWarning(count: number): string {
  return count === 1
    ? '1 réponse pas encore synchronisée sera perdue.'
    : `${count} réponses pas encore synchronisées seront perdues.`;
}

/** Back to the state of a fresh app start. Saved data is untouched. For tests. */
export function resetSyncStore() {
  stopListening?.();
  stopListening = null;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  pending = new Set();
  owner = null;
  loadingState = null;
  running = null;
  runAgain = false;
  status = IDLE;
}
