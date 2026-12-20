import {
  chunk,
  fromRemote,
  mergeReviews,
  migrateSaved,
  toRemote,
  type RemoteReview,
  type SyncedReview,
} from '../src/lib/syncCore';

const EARLY = '2026-12-19T10:00:00.000Z';
const LATE = '2026-12-20T10:00:00.000Z';

const local = (updatedAt: string, box: 1 | 2 | 3 | 4 | 5 = 2): SyncedReview => ({
  box,
  dueAt: '2026-12-22T00:00:00.000Z',
  lastResult: 'juste',
  seenCount: 1,
  updatedAt,
});

const remote = (question_id: string, updated_at: string, box = 4): RemoteReview => ({
  question_id,
  box,
  due_at: '2026-12-28T00:00:00+00:00',
  last_result: false,
  seen_count: 7,
  updated_at,
});

describe('merge rule: per question, the latest updated_at wins', () => {
  test('local newer: the device keeps its state and uploads it', () => {
    const mine = { q: local(LATE) };
    const result = mergeReviews(mine, [remote('q', EARLY)]);

    expect(result.merged.q).toEqual(mine.q);
    expect(result.toPush).toEqual(['q']);
    expect(result.pulled).toEqual([]);
  });

  test('remote newer: the device takes the server state, whole, and uploads nothing', () => {
    const result = mergeReviews({ q: local(EARLY) }, [remote('q', LATE)]);

    expect(result.merged.q).toEqual({
      box: 4,
      dueAt: '2026-12-28T00:00:00.000Z',
      lastResult: 'a_revoir',
      seenCount: 7,
      updatedAt: LATE,
    });
    expect(result.toPush).toEqual([]);
    expect(result.pulled).toEqual(['q']);
  });

  test('only local: kept and uploaded', () => {
    const mine = { q: local(EARLY) };
    const result = mergeReviews(mine, []);

    expect(result.merged).toEqual(mine);
    expect(result.toPush).toEqual(['q']);
  });

  test('only remote: brought down, nothing to upload', () => {
    const result = mergeReviews({}, [remote('q', EARLY)]);

    expect(result.merged.q).toMatchObject({ box: 4, seenCount: 7, updatedAt: EARLY });
    expect(result.toPush).toEqual([]);
    expect(result.pulled).toEqual(['q']);
  });

  test('same date on both sides: nothing moves', () => {
    const mine = { q: local(EARLY) };
    // The same instant, written the way Postgres returns it.
    const result = mergeReviews(mine, [remote('q', '2026-12-19T10:00:00+00:00')]);

    expect(result.merged.q).toEqual(mine.q);
    expect(result.toPush).toEqual([]);
    expect(result.pulled).toEqual([]);
  });

  test('each question is decided on its own, and unusable server rows are ignored', () => {
    const mine = { a: local(LATE), b: local(EARLY), c: local(EARLY) };
    const result = mergeReviews(mine, [
      remote('a', EARLY),
      remote('b', LATE),
      remote('d', LATE),
      remote('broken', LATE, 9),
    ]);

    expect(result.toPush.sort()).toEqual(['a', 'c']);
    expect(result.pulled.sort()).toEqual(['b', 'd']);
    expect(Object.keys(result.merged).sort()).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('local format migration', () => {
  const now = new Date('2026-12-20T08:00:00.000Z');

  test('records saved before sync keep their box, due date and counters, and get updatedAt = now', () => {
    const old = {
      q1: { box: 3, dueAt: '2026-12-24T00:00:00.000Z', lastResult: 'juste', seenCount: 4 },
      q2: { box: 1, dueAt: '2026-12-19T00:00:00.000Z', lastResult: 'a_revoir', seenCount: 1 },
    };
    const { states, migrated } = migrateSaved(old, now);

    expect(migrated).toBe(true);
    expect(states).toEqual({
      q1: { ...old.q1, updatedAt: now.toISOString() },
      q2: { ...old.q2, updatedAt: now.toISOString() },
    });
  });

  test('records already in the new format are left exactly as they are', () => {
    const current = { q1: local(EARLY, 5) };
    expect(migrateSaved(current, now)).toEqual({ states: current, migrated: false });
  });

  test('malformed entries are dropped, nothing saved means no progress', () => {
    const good = local(EARLY);
    const { states } = migrateSaved({ good, badBox: { ...good, box: 9 }, text: 'x' }, now);

    expect(states).toEqual({ good });
    expect(migrateSaved(null, now)).toEqual({ states: {}, migrated: false });
  });
});

test('a state survives the trip to the server and back', () => {
  const state = local(EARLY, 3);
  const row = toRemote('q', state);

  expect(row).toEqual({
    question_id: 'q',
    box: 3,
    due_at: state.dueAt,
    last_result: true,
    seen_count: 1,
    updated_at: EARLY,
  });
  expect(fromRemote(row)).toEqual(state);
});

test('chunk splits a list into batches', () => {
  expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  expect(chunk([], 2)).toEqual([]);
});
