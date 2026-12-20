import AsyncStorage from '@react-native-async-storage/async-storage';

import { initAuth, resetAuthStore } from '../src/lib/auth';
import {
  flushReports,
  getQueuedReports,
  resetReports,
  submitReport,
  validateReport,
} from '../src/lib/reports';
import { getSupabase } from '../src/lib/supabase';
import { createFakeSupabase, type FakeSupabase } from '../testUtils/fakeSupabase';

jest.mock('../src/lib/supabase', () => ({ isSupabaseConfigured: true, getSupabase: jest.fn() }));

let fake: FakeSupabase;
const useClient = (client: FakeSupabase | null) =>
  jest.mocked(getSupabase).mockReturnValue((client?.client ?? null) as never);

beforeEach(async () => {
  await AsyncStorage.clear();
  resetReports();
  resetAuthStore();
  fake = createFakeSupabase();
  useClient(fake);
});

afterEach(() => resetAuthStore());

describe('report validation', () => {
  test('accepts a known type, trims the comment, and stores an empty comment as null', () => {
    expect(
      validateReport({ questionId: 'q1', type: 'reponse', description: '  2+2=5 ? ' }),
    ).toEqual({ ok: true, report: { question_id: 'q1', type: 'reponse', description: '2+2=5 ?' } });
    expect(validateReport({ questionId: 'q1', type: 'autre', description: '   ' })).toEqual({
      ok: true,
      report: { question_id: 'q1', type: 'autre', description: null },
    });
  });

  test('refuses a missing or unknown type, a comment over 500 characters, a missing question', () => {
    const base = { questionId: 'q1', type: 'enonce', description: '' };

    expect(validateReport({ ...base, type: null })).toEqual({
      ok: false,
      message: 'Choisis le type de problème.',
    });
    expect(validateReport({ ...base, type: 'spam' }).ok).toBe(false);
    expect(validateReport({ ...base, description: 'x'.repeat(500) }).ok).toBe(true);
    expect(validateReport({ ...base, description: 'x'.repeat(501) })).toEqual({
      ok: false,
      message: 'Le commentaire est limité à 500 caractères.',
    });
    expect(validateReport({ ...base, questionId: ' ' }).ok).toBe(false);
  });

  test('an invalid report is not queued', async () => {
    expect((await submitReport({ questionId: 'q1', type: null, description: '' })).ok).toBe(false);
    expect(await getQueuedReports()).toEqual([]);
  });
});

describe('report queue', () => {
  const report = { questionId: 'q1', type: 'explication', description: 'Signe inversé.' };

  test('online and without an account: sent at once, with no user id', async () => {
    expect(await submitReport(report)).toEqual({ ok: true });
    expect(await flushReports()).toBe(0);

    expect(fake.state.reports).toEqual([
      {
        id: expect.any(String),
        question_id: 'q1',
        type: 'explication',
        description: 'Signe inversé.',
        user_id: null,
      },
    ]);
  });

  test('signed in: the report carries the user id', async () => {
    initAuth();
    fake.signIn('alice');

    await submitReport(report);
    await flushReports();

    expect(fake.state.reports[0]).toMatchObject({ question_id: 'q1', user_id: 'alice' });
  });

  test('offline: the report waits on the device and is sent later, once', async () => {
    fake.state.online = false;

    expect(await submitReport(report)).toEqual({ ok: true }); // "Merci, c'est noté." either way
    expect(await flushReports()).toBe(1);
    expect(await getQueuedReports()).toHaveLength(1);
    expect(fake.state.reports).toEqual([]);

    fake.state.online = true;
    expect(await flushReports()).toBe(0);
    expect(await flushReports()).toBe(0);

    expect(fake.state.reports).toHaveLength(1);
    expect(await getQueuedReports()).toEqual([]);
  });

  test('without Supabase keys: reports are kept on the device, and sent once a client exists', async () => {
    useClient(null);

    expect(await submitReport(report)).toEqual({ ok: true });
    expect(await submitReport({ ...report, questionId: 'q2' })).toEqual({ ok: true });
    expect(await flushReports()).toBe(2);

    useClient(fake);
    expect(await flushReports()).toBe(0);
    expect(fake.state.reports.map((sent) => sent.question_id)).toEqual(['q1', 'q2']);
  });

  test('a report the server already has (lost reply) is not sent twice nor kept forever', async () => {
    fake.state.online = false;
    await submitReport(report);
    await flushReports();
    const [queued] = await getQueuedReports();
    fake.state.reports.push({ ...queued, user_id: null }); // the earlier attempt did arrive
    fake.state.online = true;

    expect(await flushReports()).toBe(0);
    expect(fake.state.reports).toHaveLength(1);
  });
});
