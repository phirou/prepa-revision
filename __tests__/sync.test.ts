import AsyncStorage from '@react-native-async-storage/async-storage';

import { flushBeforeSignOut, signOutAndClear } from '../src/lib/account';
import { getAuth, initAuth, resetAuthStore } from '../src/lib/auth';
import {
  getReviews,
  loadReviews,
  recordReview,
  resetReviewStore,
  REVIEWS_KEY,
} from '../src/lib/reviewStore';
import { getJSON, setJSON } from '../src/lib/storage';
import { getSupabase } from '../src/lib/supabase';
import {
  getSyncStatus,
  initSync,
  OWNER_KEY,
  PENDING_KEY,
  resetSyncStore,
  syncLabel,
  syncNow,
  unsyncedWarning,
} from '../src/lib/sync';
import { createFakeSupabase, type FakeSupabase } from '../testUtils/fakeSupabase';

jest.mock('../src/lib/supabase', () => ({ isSupabaseConfigured: true, getSupabase: jest.fn() }));

const T1 = new Date('2026-12-18T10:00:00.000Z');
const T2 = new Date('2026-12-19T10:00:00.000Z');
const T3 = new Date('2026-12-20T10:00:00.000Z');

let fake: FakeSupabase;

/** Lets the work started by an event (storage reads, a triggered sync) finish. */
async function settle() {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  await syncNow();
}

async function startApp() {
  initSync();
  initAuth();
  await settle();
}

const serverRow = (userId: string, questionId: string) =>
  fake.state.reviews.find((row) => row.user_id === userId && row.question_id === questionId);

beforeEach(async () => {
  await AsyncStorage.clear();
  resetReviewStore();
  resetSyncStore();
  resetAuthStore();
  fake = createFakeSupabase();
  jest.mocked(getSupabase).mockReturnValue(fake.client as never);
});

afterEach(() => {
  resetSyncStore();
  resetAuthStore();
});

test('signing in keeps the anonymous progress, uploads it, and brings down the account progress', async () => {
  await recordReview('made-without-account', 'juste', T1);
  fake.state.reviews.push({
    user_id: 'alice',
    question_id: 'made-on-another-device',
    box: 3,
    due_at: '2026-12-24T00:00:00+00:00',
    last_result: true,
    seen_count: 2,
    updated_at: T2.toISOString(),
  });
  await startApp();
  expect(fake.state.reviews).toHaveLength(1); // nothing leaves the device without an account

  fake.signIn('alice');
  await settle();

  expect(serverRow('alice', 'made-without-account')).toMatchObject({ box: 2, last_result: true });
  expect(getReviews().states['made-on-another-device']).toMatchObject({ box: 3, seenCount: 2 });
  expect(Object.keys((await getJSON<object>(REVIEWS_KEY)) ?? {}).sort()).toEqual([
    'made-on-another-device',
    'made-without-account',
  ]);
  expect(getSyncStatus().pending).toBe(0);
  expect(syncLabel(getSyncStatus())).toBe('Synchronisé');
});

test('the latest answer wins, in both directions', async () => {
  await recordReview('newer-here', 'juste', T3);
  await recordReview('newer-there', 'juste', T1);
  const there = { box: 5, due_at: T3.toISOString(), last_result: true, seen_count: 9 };
  fake.state.reviews.push(
    { user_id: 'alice', question_id: 'newer-here', ...there, updated_at: T2.toISOString() },
    { user_id: 'alice', question_id: 'newer-there', ...there, updated_at: T2.toISOString() },
  );
  await startApp();
  fake.signIn('alice');
  await settle();

  expect(serverRow('alice', 'newer-here')).toMatchObject({ box: 2, seen_count: 1 });
  expect(getReviews().states['newer-here']).toMatchObject({ box: 2, seenCount: 1 });
  expect(serverRow('alice', 'newer-there')).toMatchObject({ box: 5, seen_count: 9 });
  expect(getReviews().states['newer-there']).toMatchObject({ box: 5, seenCount: 9 });
});

test('an answer is saved locally first, stays pending while the push fails, and is sent on retry', async () => {
  await startApp();
  fake.signIn('alice');
  await settle();

  fake.state.online = false;
  expect(await recordReview('q1', 'juste', T3)).toBe(true); // the revision loop never waits
  await settle();

  expect(getReviews().states.q1).toMatchObject({ box: 2 });
  expect(getSyncStatus()).toMatchObject({ pending: 1, failed: true });
  expect(syncLabel(getSyncStatus())).toBe('En attente (1)');
  expect(await getJSON(PENDING_KEY)).toEqual(['q1']);
  expect(serverRow('alice', 'q1')).toBeUndefined();

  // An app restart does not forget what is pending.
  resetSyncStore();
  initSync();
  await settle();
  expect(getSyncStatus().pending).toBe(1);

  fake.state.online = true;
  expect(await syncNow()).toBe(true);

  expect(serverRow('alice', 'q1')).toMatchObject({ box: 2, updated_at: T3.toISOString() });
  expect(getSyncStatus()).toMatchObject({ pending: 0, failed: false });
  expect(await getJSON(PENDING_KEY)).toEqual([]);
});

test('without an account nothing is pending and nothing is sent', async () => {
  await startApp();
  await recordReview('q1', 'juste', T3);
  await settle();

  expect(getSyncStatus().pending).toBe(0);
  expect(fake.state.upserts).toBe(0);
  expect(fake.state.reviews).toEqual([]);
});

test('sign-out uploads what is pending, then erases the progress of the device', async () => {
  await startApp();
  fake.signIn('alice');
  await settle();
  await recordReview('q1', 'juste', T3);

  expect(await flushBeforeSignOut()).toBe(0);
  expect(serverRow('alice', 'q1')).toBeDefined();

  await signOutAndClear();

  expect(getAuth().status).toBe('signedOut');
  expect(getReviews().states).toEqual({});
  expect(await getJSON(REVIEWS_KEY)).toBeNull();
  expect(await getJSON(OWNER_KEY)).toBeNull();
  expect(serverRow('alice', 'q1')).toBeDefined(); // the account keeps it
});

test('sign-out with answers that cannot be uploaded reports how many would be lost', async () => {
  await startApp();
  fake.signIn('alice');
  await settle();
  fake.state.online = false;
  await recordReview('q1', 'juste', T2);
  await recordReview('q2', 'a_revoir', T3);
  await settle();

  const left = await flushBeforeSignOut();

  expect(left).toBe(2);
  expect(unsyncedWarning(left)).toBe('2 réponses pas encore synchronisées seront perdues.');
  expect(unsyncedWarning(1)).toBe('1 réponse pas encore synchronisée sera perdue.');
  // Nothing is erased until the user confirms.
  expect(Object.keys(getReviews().states).sort()).toEqual(['q1', 'q2']);

  await signOutAndClear(); // the user confirmed: works offline too

  expect(getAuth().status).toBe('signedOut');
  expect(getReviews().states).toEqual({});
  expect(await getJSON(PENDING_KEY)).toBeNull();
  expect(getSyncStatus().pending).toBe(0);
});

test('progress left on the device by another account is never uploaded to the next one', async () => {
  await recordReview('alice-question', 'juste', T1);
  await setJSON(OWNER_KEY, 'alice'); // Alice's session ended without a sign-out
  await startApp();

  fake.signIn('bob');
  await settle();

  expect(fake.state.reviews).toEqual([]);
  expect(getReviews().states).toEqual({});
  expect(await getJSON(OWNER_KEY)).toBe('bob');
});

test('progress saved by the previous version of the app is migrated on load, then synced', async () => {
  const old = { box: 3, dueAt: '2026-12-24T00:00:00.000Z', lastResult: 'juste', seenCount: 4 };
  await setJSON(REVIEWS_KEY, { q1: old });

  await loadReviews();
  expect(getReviews().states.q1).toEqual({ ...old, updatedAt: expect.any(String) });
  expect(await getJSON(REVIEWS_KEY)).toEqual({ q1: getReviews().states.q1 });

  await startApp();
  fake.signIn('alice');
  await settle();
  expect(serverRow('alice', 'q1')).toMatchObject({ box: 3, seen_count: 4, last_result: true });
});
