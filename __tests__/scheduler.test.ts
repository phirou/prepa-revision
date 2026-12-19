import {
  buildSession,
  countDue,
  grade,
  isDue,
  isMastered,
  type Box,
  type ReviewState,
  type ReviewStates,
} from '../src/lib/scheduler';
import type { Question } from '../src/lib/types';

// Fixed "now": Saturday 19 December 2026, 18:30 local time.
const now = new Date(2026, 11, 19, 18, 30);
/** Start of the local day, `days` after `now`: where the scheduler puts due dates. */
const dayAfter = (days: number) => new Date(2026, 11, 19 + days).toISOString();

const state = (box: Box, dueAt: string, seenCount = 1): ReviewState => ({
  box,
  dueAt,
  lastResult: 'juste',
  seenCount,
});

const question = (id: string): Question => ({
  id,
  chapter_id: 't-chapter',
  type: 'qcm',
  enonce: `Énoncé ${id}`,
  choices: [{ texte: 'oui', correct: true }],
  explication: 'Parce que.',
  difficulte: 1,
  statut: 'a_valider',
});

describe('grade', () => {
  test('a first correct answer moves to box 2, due in 2 days', () => {
    expect(grade(undefined, 'juste', now)).toEqual({
      box: 2,
      dueAt: dayAfter(2),
      lastResult: 'juste',
      seenCount: 1,
    });
  });

  test.each([
    [2, 3, 4],
    [3, 4, 8],
    [4, 5, 16], // crosses into January 2027
    [5, 5, 16], // capped at box 5
  ] as const)('correct in box %i moves to box %i, due in %i days', (from, to, days) => {
    const next = grade(state(from, dayAfter(0), 3), 'juste', now);

    expect(next.box).toBe(to);
    expect(next.dueAt).toBe(dayAfter(days));
    expect(next.lastResult).toBe('juste');
    expect(next.seenCount).toBe(4);
  });

  test('a wrong answer drops to box 1 and is due today', () => {
    const next = grade(state(4, dayAfter(0), 5), 'a_revoir', now);

    expect(next).toEqual({ box: 1, dueAt: dayAfter(0), lastResult: 'a_revoir', seenCount: 6 });
    expect(isDue(next, now)).toBe(true);
  });

  test('a first wrong answer stays in box 1, due today', () => {
    expect(grade(undefined, 'a_revoir', now)).toMatchObject({ box: 1, dueAt: dayAfter(0) });
  });
});

describe('isDue', () => {
  test('a question is due for the whole of its due day, not before', () => {
    const dueInTwoDays = grade(undefined, 'juste', now);

    expect(isDue(dueInTwoDays, now)).toBe(false);
    expect(isDue(dueInTwoDays, new Date(2026, 11, 20, 23, 59))).toBe(false);
    expect(isDue(dueInTwoDays, new Date(2026, 11, 21, 0, 0))).toBe(true);
    expect(isDue(dueInTwoDays, new Date(2026, 11, 21, 7, 45))).toBe(true);
  });
});

describe('isMastered', () => {
  test('only boxes 4 and 5 are mastered', () => {
    const mastered = ([1, 2, 3, 4, 5] as const).map((box) => isMastered(state(box, dayAfter(0))));

    expect(mastered).toEqual([false, false, false, true, true]);
  });
});

describe('buildSession', () => {
  const bank = ['new1', 'due-recent', 'later', 'new2', 'due-old', 'new3'].map(question);
  const states: ReviewStates = {
    'due-recent': state(2, dayAfter(0)),
    'due-old': state(1, dayAfter(-3)),
    later: state(3, dayAfter(4)),
  };
  const ids = (questions: Question[]) => questions.map((q) => q.id);

  test('returns due questions (most overdue first) before never-seen ones', () => {
    expect(ids(buildSession(bank, states, now, 10))).toEqual([
      'due-old',
      'due-recent',
      'new1',
      'new2',
      'new3',
    ]);
  });

  test('leaves out seen questions that are not due yet', () => {
    expect(ids(buildSession(bank, states, now, 10))).not.toContain('later');
  });

  test('respects the size, keeping the due questions first', () => {
    expect(ids(buildSession(bank, states, now, 3))).toEqual(['due-old', 'due-recent', 'new1']);
    expect(buildSession(bank, states, now, 1)).toHaveLength(1);
    expect(buildSession(bank, states, now, 0)).toEqual([]);
  });

  test('defaults to 10 questions', () => {
    const bigBank = Array.from({ length: 25 }, (_, i) => question(`q${i}`));

    expect(buildSession(bigBank, {}, now)).toHaveLength(10);
  });

  test('is empty when everything has been seen and nothing is due', () => {
    expect(buildSession([question('later')], states, now, 10)).toEqual([]);
  });
});

describe('countDue', () => {
  test('counts seen questions that are due, ignoring new ones and unknown ids', () => {
    const bank = ['a', 'b', 'c', 'd'].map(question);
    const states: ReviewStates = {
      a: state(1, dayAfter(0)),
      b: state(2, dayAfter(-1)),
      c: state(3, dayAfter(2)),
      'not-in-bank': state(1, dayAfter(-9)),
    };

    expect(countDue(bank, states, now)).toBe(2);
    expect(countDue(bank, {}, now)).toBe(0);
  });
});
