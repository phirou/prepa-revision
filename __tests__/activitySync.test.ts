import AsyncStorage from '@react-native-async-storage/async-storage';

import { deleteAccountAndClear, signOutAndClear } from '../src/lib/account';
import { ACTIVITY_KEY, getActivity, loadActivity } from '../src/lib/activityStore';
import { initAuth, resetAuthStore } from '../src/lib/auth';
import { dayKey, type ActivityLog } from '../src/lib/progress';
import { recordReview, resetReviewStore } from '../src/lib/reviewStore';
import { getJSON, setJSON } from '../src/lib/storage';
import { getSupabase } from '../src/lib/supabase';
import {
  getSyncStatus,
  initSync,
  OWNER_KEY,
  PENDING_DAYS_KEY,
  resetSyncStore,
  syncNow,
} from '../src/lib/sync';
import { mergeActivity, mergeDay, type RemoteActivityDay } from '../src/lib/syncCore';
import { createFakeSupabase, type FakeSupabase } from '../testUtils/fakeSupabase';

jest.mock('../src/lib/supabase', () => ({ isSupabaseConfigured: true, getSupabase: jest.fn() }));

const T1 = '2026-12-18T10:00:00.000Z';
const T2 = '2026-12-19T10:00:00.000Z';

const local = (day: string, answers: number, correct: number, updatedAt = T1) => ({
  day,
  answers,
  correct,
  updatedAt,
});
const remote = (
  day: string,
  answers: number,
  correct: number,
  updated_at = T1,
): RemoteActivityDay => ({ day, answers, correct, updated_at });

describe('merging the activity log, day by day', () => {
  test('the device is ahead: the day is uploaded, nothing changes locally', () => {
    const mine: ActivityLog = { '2026-12-18': local('2026-12-18', 8, 6, T2) };
    const result = mergeActivity(mine, [remote('2026-12-18', 5, 4, T1)]);

    expect(result.merged['2026-12-18']).toEqual(local('2026-12-18', 8, 6, T2));
    expect(result.toPush).toEqual(['2026-12-18']);
    expect(result.pulled).toEqual([]);
  });

  test('the server is ahead: the day is taken from it, nothing is uploaded', () => {
    const mine: ActivityLog = { '2026-12-18': local('2026-12-18', 2, 1, T1) };
    const result = mergeActivity(mine, [remote('2026-12-18', 9, 7, '2026-12-19T10:00:00+00:00')]);

    expect(result.merged['2026-12-18']).toEqual(local('2026-12-18', 9, 7, T2));
    expect(result.toPush).toEqual([]);
    expect(result.pulled).toEqual(['2026-12-18']);
  });

  test('the same day on two devices: the larger count of each is kept, and both sides move', () => {
    // Phone: 5 answers, 1 right. Laptop (already on the server): 3 answers, all right.
    const mine: ActivityLog = { '2026-12-18': local('2026-12-18', 5, 1, T1) };
    const result = mergeActivity(mine, [remote('2026-12-18', 3, 3, T2)]);

    expect(result.merged['2026-12-18']).toEqual(local('2026-12-18', 5, 3, T2));
    expect(result.toPush).toEqual(['2026-12-18']);
    expect(result.pulled).toEqual(['2026-12-18']);
  });

  test('days known to one side only go to the other', () => {
    const mine: ActivityLog = { '2026-12-18': local('2026-12-18', 1, 1) };
    const result = mergeActivity(mine, [remote('2026-12-17', 4, 2)]);

    expect(Object.keys(result.merged).sort()).toEqual(['2026-12-17', '2026-12-18']);
    expect(result.toPush).toEqual(['2026-12-18']);
    expect(result.pulled).toEqual(['2026-12-17']);
  });

  test('identical days: nothing moves', () => {
    const mine: ActivityLog = { '2026-12-18': local('2026-12-18', 4, 2) };
    const result = mergeActivity(mine, [remote('2026-12-18', 4, 2, T2)]);

    expect(result.toPush).toEqual([]);
    expect(result.pulled).toEqual([]);
  });

  test('merging is order-independent and repeatable, so devices converge', () => {
    const a = local('2026-12-18', 5, 1, T1);
    const b = local('2026-12-18', 3, 3, T2);

    expect(mergeDay(a, b)).toEqual(mergeDay(b, a));
    expect(mergeDay(mergeDay(a, b), b)).toEqual(mergeDay(a, b));
  });

  test('unusable server rows are ignored', () => {
    const result = mergeActivity({}, [
      remote('not-a-day', 1, 1),
      remote('2026-12-18', 1, 5), // more right than answered
      remote('2026-12-19', 2, 1, 'not a date'),
    ]);
    expect(result).toEqual({ merged: {}, toPush: [], pulled: [] });
  });
});

describe('syncing the activity log with an account', () => {
  let fake: FakeSupabase;

  const NOON = new Date(2026, 11, 20, 12);
  const TODAY = dayKey(NOON);

  async function settle() {
    for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
    await syncNow();
  }

  async function startApp() {
    initSync();
    initAuth();
    await settle();
  }

  const serverDay = (userId: string, day: string) =>
    fake.state.activityDays.find((row) => row.user_id === userId && row.day === day);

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

  test('signing in uploads the activity made without an account and brings down the account’s', async () => {
    await recordReview('q1', 'juste', NOON);
    await recordReview('q2', 'a_revoir', NOON);
    fake.state.activityDays.push({ user_id: 'alice', ...remote('2026-12-01', 6, 5) });
    await startApp();
    expect(fake.state.activityDays).toHaveLength(1); // nothing leaves the device without an account

    fake.signIn('alice');
    await settle();

    expect(serverDay('alice', TODAY)).toMatchObject({ answers: 2, correct: 1 });
    expect(getActivity().log['2026-12-01']).toMatchObject({ answers: 6, correct: 5 });
    expect(Object.keys((await getJSON<object>(ACTIVITY_KEY)) ?? {}).sort()).toEqual([
      '2026-12-01',
      TODAY,
    ]);
    expect(getSyncStatus()).toMatchObject({ pending: 0, pendingDays: 0, failed: false });
  });

  test('a day stays pending while the upload fails, survives a restart, and is sent on retry', async () => {
    await startApp();
    fake.signIn('alice');
    await settle();

    fake.state.online = false;
    await recordReview('q1', 'juste', NOON);
    await settle();

    expect(getActivity().log[TODAY]).toMatchObject({ answers: 1, correct: 1 }); // local first
    expect(getSyncStatus()).toMatchObject({ pendingDays: 1, failed: true });
    expect(await getJSON(PENDING_DAYS_KEY)).toEqual([TODAY]);
    expect(serverDay('alice', TODAY)).toBeUndefined();

    resetSyncStore();
    initSync();
    await settle();
    expect(getSyncStatus().pendingDays).toBe(1);

    fake.state.online = true;
    expect(await syncNow()).toBe(true);

    expect(serverDay('alice', TODAY)).toMatchObject({ answers: 1, correct: 1 });
    expect(getSyncStatus()).toMatchObject({ pendingDays: 0, failed: false });
    expect(await getJSON(PENDING_DAYS_KEY)).toEqual([]);
  });

  test('the same day on two devices: this device keeps the larger counts and uploads them', async () => {
    await recordReview('q1', 'a_revoir', NOON);
    await recordReview('q2', 'a_revoir', NOON);
    await recordReview('q3', 'a_revoir', NOON);
    fake.state.activityDays.push({ user_id: 'alice', ...remote(TODAY, 2, 2) });
    await startApp();

    fake.signIn('alice');
    await settle();

    expect(getActivity().log[TODAY]).toMatchObject({ answers: 3, correct: 2 });
    expect(serverDay('alice', TODAY)).toMatchObject({ answers: 3, correct: 2 });
  });

  test('without an account nothing is pending and nothing is sent', async () => {
    await startApp();
    await recordReview('q1', 'juste', NOON);
    await settle();

    expect(getSyncStatus().pendingDays).toBe(0);
    expect(fake.state.activityDays).toEqual([]);
    expect(await getJSON(PENDING_DAYS_KEY)).toBeNull();
  });

  test('sign-out erases the activity of the device; the account keeps it', async () => {
    await startApp();
    fake.signIn('alice');
    await settle();
    await recordReview('q1', 'juste', NOON);
    await settle();

    await signOutAndClear();

    expect(getActivity().log).toEqual({});
    expect(await getJSON(ACTIVITY_KEY)).toBeNull();
    expect(await getJSON(PENDING_DAYS_KEY)).toBeNull();
    expect(serverDay('alice', TODAY)).toBeDefined();
  });

  test('deleting the account removes its activity, on the server and on the device', async () => {
    await startApp();
    fake.signIn('alice');
    await settle();
    await recordReview('q1', 'juste', NOON);
    await settle();
    expect(serverDay('alice', TODAY)).toBeDefined();

    expect(await deleteAccountAndClear()).toEqual({ ok: true });

    expect(fake.state.activityDays).toEqual([]);
    expect(getActivity().log).toEqual({});
  });

  test('activity left on the device by another account is never uploaded to the next one', async () => {
    await recordReview('alice-question', 'juste', NOON);
    await setJSON(OWNER_KEY, 'alice'); // Alice's session ended without a sign-out
    await startApp();

    fake.signIn('bob');
    await settle();

    expect(fake.state.activityDays).toEqual([]);
    expect(getActivity().log).toEqual({});
  });

  test('the saved log is read back after a restart', async () => {
    await recordReview('q1', 'juste', NOON);
    resetReviewStore(); // forgets reviews and activity in memory, as a restart does
    expect(getActivity().loaded).toBe(false);

    await loadActivity();

    expect(getActivity().log[TODAY]).toMatchObject({ answers: 1, correct: 1 });
  });
});
