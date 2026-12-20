import {
  addAnswer,
  BADGE_RULES,
  badges,
  chapterMastery,
  computeProgress,
  dayKey,
  levelFromXp,
  readActivity,
  streaks,
  totals,
  totalXp,
  xpFor,
  xpToNextLevel,
  type ActivityLog,
  type BadgeFacts,
  type BadgeId,
} from '../src/lib/progress';
import type { ReviewStates } from '../src/lib/scheduler';
import type { Chapter, Question } from '../src/lib/types';

/** A log from [day, answers, correct] triples. */
function logOf(...days: [string, number, number][]): ActivityLog {
  return Object.fromEntries(
    days.map(([day, answers, correct]) => [
      day,
      { day, answers, correct, updatedAt: `${day}T12:00:00.000Z` },
    ]),
  );
}

/** Noon, local time, on a day of December 2026. */
const dec = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('XP', () => {
  test('a correct answer is worth 10 XP, a wrong one 2: effort counts', () => {
    expect(xpFor(1, 1)).toBe(10);
    expect(xpFor(1, 0)).toBe(2);
    expect(xpFor(10, 7)).toBe(7 * 10 + 3 * 2);
    expect(xpFor(0, 0)).toBe(0);
  });

  test('total XP adds up every day of the log', () => {
    expect(totalXp({})).toBe(0);
    expect(totalXp(logOf(['2026-12-18', 4, 3], ['2026-12-20', 2, 0]))).toBe(32 + 4);
  });
});

describe('levels', () => {
  test('the curve: level n needs 100 × n XP to reach n + 1', () => {
    expect([1, 2, 3, 4].map(xpToNextLevel)).toEqual([100, 200, 300, 400]);
  });

  test('a new user is level 1 with an empty bar', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, xpInLevel: 0, xpForNext: 100, ratio: 0 });
  });

  test('levels change exactly at the thresholds', () => {
    expect(levelFromXp(99)).toMatchObject({ level: 1, xpInLevel: 99, xpForNext: 100 });
    expect(levelFromXp(100)).toMatchObject({ level: 2, xpInLevel: 0, xpForNext: 200 });
    expect(levelFromXp(299)).toMatchObject({ level: 2, xpInLevel: 199 });
    expect(levelFromXp(300)).toMatchObject({ level: 3, xpInLevel: 0, xpForNext: 300 });
    // 100 + 200 + 300 + 400 = 1000 XP to reach level 5.
    expect(levelFromXp(999).level).toBe(4);
    expect(levelFromXp(1000)).toMatchObject({ level: 5, xpInLevel: 0, xpForNext: 500 });
  });

  test('the ratio is the filled part of the bar', () => {
    expect(levelFromXp(50).ratio).toBe(0.5);
    expect(levelFromXp(200).ratio).toBe(0.5);
  });
});

describe('the activity log', () => {
  test('each answer is counted on the local day it was given', () => {
    let log = addAnswer({}, 'juste', dec(20, 9));
    log = addAnswer(log, 'a_revoir', dec(20, 18));
    log = addAnswer(log, 'juste', dec(21, 8));

    expect(log['2026-12-20']).toMatchObject({ day: '2026-12-20', answers: 2, correct: 1 });
    expect(log['2026-12-21']).toMatchObject({ answers: 1, correct: 1 });
    expect(log['2026-12-20'].updatedAt).toBe(dec(20, 18).toISOString());
    expect(totals(log)).toEqual({ answers: 3, correct: 2, activeDays: 2 });
  });

  test('midnight, local time, separates two days', () => {
    expect(dayKey(dec(19, 23, 59))).toBe('2026-12-19');
    expect(dayKey(dec(20, 0, 1))).toBe('2026-12-20');
    expect(dayKey(new Date(2027, 0, 5, 7))).toBe('2027-01-05');
  });

  test('malformed saved entries are dropped', () => {
    const good = { day: '2026-12-20', answers: 3, correct: 2, updatedAt: dec(20).toISOString() };
    expect(
      readActivity({
        '2026-12-20': good,
        'not-a-day': { ...good, day: 'yesterday' },
        '2026-12-21': { ...good, day: '2026-12-21', correct: 9 }, // more right than answered
        '2026-12-22': { ...good, day: '2026-12-22', answers: -1 },
        '2026-12-23': 'broken',
      }),
    ).toEqual({ '2026-12-20': good });
    expect(readActivity(null)).toEqual({});
    expect(readActivity('nonsense')).toEqual({});
  });
});

describe('streak', () => {
  test('no answers, no streak', () => {
    expect(streaks({}, dec(20))).toEqual({ current: 0, best: 0, activeToday: false });
  });

  test('consecutive days ending today', () => {
    const log = logOf(['2026-12-18', 1, 1], ['2026-12-19', 2, 0], ['2026-12-20', 1, 1]);
    expect(streaks(log, dec(20))).toEqual({ current: 3, best: 3, activeToday: true });
  });

  test('yesterday still counts: the day is not over', () => {
    const log = logOf(['2026-12-18', 1, 1], ['2026-12-19', 1, 1]);
    expect(streaks(log, dec(20))).toEqual({ current: 2, best: 2, activeToday: false });
  });

  test('two days without an answer end the streak; the best one is kept', () => {
    const log = logOf(['2026-12-17', 1, 1], ['2026-12-18', 1, 1]);
    expect(streaks(log, dec(20))).toEqual({ current: 0, best: 2, activeToday: false });
  });

  test('a gap day restarts the count', () => {
    const log = logOf(
      ['2026-12-15', 1, 1],
      ['2026-12-16', 1, 1],
      ['2026-12-17', 1, 1],
      // nothing on the 18th
      ['2026-12-19', 1, 1],
      ['2026-12-20', 1, 1],
    );
    expect(streaks(log, dec(20))).toEqual({ current: 2, best: 3, activeToday: true });
  });

  test('an answer at 23:59 and one at 00:01 are two days in a row', () => {
    let log = addAnswer({}, 'juste', dec(19, 23, 59));
    log = addAnswer(log, 'a_revoir', dec(20, 0, 1));
    expect(streaks(log, dec(20, 0, 2))).toEqual({ current: 2, best: 2, activeToday: true });
  });

  test('just after midnight, yesterday’s streak is still alive', () => {
    const log = addAnswer({}, 'juste', dec(19, 23, 59));
    expect(streaks(log, dec(20, 0, 1))).toEqual({ current: 1, best: 1, activeToday: false });
    // ...and gone a day later.
    expect(streaks(log, dec(21, 0, 1)).current).toBe(0);
  });

  test('a streak crosses the end of a month and of a year', () => {
    const log = logOf(['2026-12-30', 1, 1], ['2026-12-31', 1, 1], ['2027-01-01', 1, 1]);
    expect(streaks(log, new Date(2027, 0, 1, 12))).toMatchObject({ current: 3, best: 3 });
  });

  test('a day with zero answers does not count', () => {
    const log = logOf(['2026-12-19', 0, 0], ['2026-12-20', 1, 0]);
    expect(streaks(log, dec(20))).toMatchObject({ current: 1, best: 1 });
  });
});

describe('chapter mastery', () => {
  const chapters: Chapter[] = [
    { id: 'a', nom: 'Chapitre A', ordre: 1 },
    { id: 'b', nom: 'Chapitre B', ordre: 2 },
    { id: 'empty', nom: 'Chapitre vide', ordre: 3 },
  ];
  const question = (id: string, chapter_id: string): Question => ({
    id,
    chapter_id,
    type: 'qcm',
    enonce: id,
    choices: [{ texte: 'x', correct: true }],
    explication: '',
    difficulte: 1,
    statut: 'a_valider',
  });
  const questions = [
    question('a1', 'a'),
    question('a2', 'a'),
    question('a3', 'a'),
    question('a4', 'a'),
    question('b1', 'b'),
  ];
  const state = (box: 1 | 2 | 3 | 4 | 5) => ({
    box,
    dueAt: '2026-12-20T00:00:00.000Z',
    lastResult: 'juste' as const,
    seenCount: 1,
  });

  test('the share of a chapter’s questions in box 4 or 5', () => {
    const states: ReviewStates = { a1: state(4), a2: state(5), a3: state(3), b1: state(5) };
    const [a, b, empty] = chapterMastery(chapters, questions, states);

    expect(a).toMatchObject({ total: 4, mastered: 2, percent: 50 }); // a4 never seen
    expect(b).toMatchObject({ total: 1, mastered: 1, percent: 100 });
    expect(empty).toMatchObject({ total: 0, mastered: 0, percent: 0 });
  });

  test('nothing seen yet: 0 % everywhere', () => {
    expect(chapterMastery(chapters, questions, {}).map((m) => m.percent)).toEqual([0, 0, 0]);
  });

  test('the percentage is rounded', () => {
    const three = [question('c1', 'a'), question('c2', 'a'), question('c3', 'a')];
    expect(chapterMastery(chapters, three, { c1: state(4) })[0].percent).toBe(33);
  });
});

describe('badges', () => {
  const NOTHING: BadgeFacts = {
    totals: { answers: 0, correct: 0, activeDays: 0 },
    streaks: { current: 0, best: 0, activeToday: false },
    level: 1,
    mastery: [],
  };
  const unlocked = (facts: Partial<BadgeFacts>): BadgeId[] =>
    badges({ ...NOTHING, ...facts })
      .filter((badge) => badge.unlocked)
      .map((badge) => badge.id);
  const chapter: Chapter = { id: 'a', nom: 'A', ordre: 1 };

  test('there are six, all locked for a new user, each with a way to get it', () => {
    const all = badges(NOTHING);
    expect(all.map((badge) => badge.name)).toEqual([
      'Première session',
      '3 jours d’affilée',
      '7 jours d’affilée',
      '100 bonnes réponses',
      'Premier chapitre maîtrisé',
      'Niveau 5',
    ]);
    expect(all.every((badge) => !badge.unlocked && badge.how.length > 0)).toBe(true);
    expect(BADGE_RULES).toHaveLength(6);
  });

  test('Première session: one answer, right or wrong', () => {
    expect(unlocked({ totals: { answers: 1, correct: 0, activeDays: 1 } })).toEqual([
      'premiere-session',
    ]);
  });

  test('3 jours d’affilée and 7 jours d’affilée follow the best streak, so they are kept', () => {
    const streak = (best: number) => ({ current: 0, best, activeToday: false });
    expect(unlocked({ streaks: streak(2) })).toEqual([]);
    expect(unlocked({ streaks: streak(3) })).toEqual(['serie-3']);
    expect(unlocked({ streaks: streak(6) })).toEqual(['serie-3']);
    expect(unlocked({ streaks: streak(7) })).toEqual(['serie-3', 'serie-7']);
  });

  test('100 bonnes réponses counts correct answers only', () => {
    const answered = (correct: number) => ({
      totals: { answers: 500, correct, activeDays: 9 },
    });
    expect(unlocked(answered(99))).toEqual(['premiere-session']);
    expect(unlocked(answered(100))).toEqual(['premiere-session', 'cent-justes']);
  });

  test('Premier chapitre maîtrisé: every question of one chapter in box 4 or 5', () => {
    const mastery = (mastered: number, total: number) => ({
      mastery: [{ chapter, total, mastered, percent: 0 }],
    });
    expect(unlocked(mastery(3, 4))).toEqual([]);
    expect(unlocked(mastery(4, 4))).toEqual(['chapitre-maitrise']);
    expect(unlocked(mastery(0, 0))).toEqual([]); // an empty chapter is not a mastered one
  });

  test('Niveau 5', () => {
    expect(unlocked({ level: 4 })).toEqual([]);
    expect(unlocked({ level: 5 })).toEqual(['niveau-5']);
  });
});

test('computeProgress derives everything from the log and the boxes', () => {
  const log = logOf(['2026-12-19', 10, 10], ['2026-12-20', 5, 0]);
  const progress = computeProgress({ log, states: {}, chapters: [], questions: [], now: dec(20) });

  expect(progress.xp).toBe(110);
  expect(progress.level).toMatchObject({ level: 2, xpInLevel: 10, xpForNext: 200 });
  expect(progress.streaks).toEqual({ current: 2, best: 2, activeToday: true });
  expect(progress.totals).toEqual({ answers: 15, correct: 10, activeDays: 2 });
  expect(progress.badges.filter((badge) => badge.unlocked).map((badge) => badge.id)).toEqual([
    'premiere-session',
  ]);
});
