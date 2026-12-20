import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getReviews,
  loadReviews,
  recordReview,
  resetReviewStore,
  REVIEWS_KEY,
} from '../src/lib/reviewStore';
import { getJSON, setJSON } from '../src/lib/storage';

const now = new Date(2026, 11, 19, 18, 30);

beforeEach(async () => {
  await AsyncStorage.clear();
  resetReviewStore();
});

describe('storage', () => {
  test('round-trips a JSON value', async () => {
    const value = { a: 1, nested: { list: [1, 2, 3] }, text: 'é' };

    expect(await setJSON('k', value)).toBe(true);
    expect(await getJSON('k')).toEqual(value);
  });

  test('returns null for a missing key or corrupted content', async () => {
    expect(await getJSON('missing')).toBeNull();

    await AsyncStorage.setItem('broken', '{not json');
    expect(await getJSON('broken')).toBeNull();
  });
});

describe('review store', () => {
  test('review states written by answers are read back after a restart', async () => {
    await recordReview('q1', 'juste', now);
    await recordReview('q2', 'a_revoir', now);
    await recordReview('q1', 'juste', now);
    const written = getReviews().states;
    expect(written.q1).toMatchObject({ box: 3, lastResult: 'juste', seenCount: 2 });
    expect(written.q2).toMatchObject({ box: 1, lastResult: 'a_revoir', seenCount: 1 });

    resetReviewStore(); // what an app restart does to memory
    expect(getReviews()).toEqual({ states: {}, loaded: false });

    await loadReviews();
    expect(getReviews()).toEqual({ states: written, loaded: true });
  });

  test('an answer recorded before the first load keeps the saved progress', async () => {
    await recordReview('old', 'juste', now);
    resetReviewStore();

    await recordReview('new', 'juste', now); // store not loaded yet at this point

    expect(Object.keys(getReviews().states).sort()).toEqual(['new', 'old']);
    expect(Object.keys((await getJSON<object>(REVIEWS_KEY)) ?? {}).sort()).toEqual(['new', 'old']);
  });

  test('starts empty, and drops malformed saved entries', async () => {
    await loadReviews();
    expect(getReviews()).toEqual({ states: {}, loaded: true });

    resetReviewStore();
    const good = { box: 2, dueAt: '2026-12-21T00:00:00.000Z', lastResult: 'juste', seenCount: 1 };
    await setJSON(REVIEWS_KEY, { good, badBox: { ...good, box: 9 }, notAnObject: 'x' });

    await loadReviews();
    // Since sync exists, a state saved without `updatedAt` gets one when it is loaded.
    expect(getReviews().states).toEqual({ good: { ...good, updatedAt: expect.any(String) } });
  });
});
