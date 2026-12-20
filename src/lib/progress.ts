// The game layer, the rules (XP, levels, streak, chapter mastery, badges).
// Pure functions only: no storage, no network, no clock (`now` is always an argument).
//
// Source of truth: the activity log, one entry per day of the device's local calendar.
// Everything here is DERIVED from it and from the Leitner boxes. Nothing derived is stored,
// so a rule can be tuned later without migrating anyone's data.
import { isMastered, reviewOf, type ReviewStates } from './scheduler';
import type { QuestionResult } from './session';
import type { Chapter, Question } from './types';

/** What the user did on one day. */
export type ActivityDay = {
  /** Local calendar day, "YYYY-MM-DD". */
  day: string;
  /** Answers given that day, right or wrong. */
  answers: number;
  /** How many of them were right. */
  correct: number;
  /** ISO date-time of the last change. */
  updatedAt: string;
};

/** The activity log, keyed by day. */
export type ActivityLog = Record<string, ActivityDay>;

// ------------------------------------------------------------------------------------------
// Days
// ------------------------------------------------------------------------------------------

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The local calendar day of `date`, as "YYYY-MM-DD". 23:59 and 00:01 are two different days. */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** A day as a count of days, so that consecutive days differ by exactly 1 (no DST surprises). */
function dayNumber(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, date) / 86_400_000);
}

function isDay(value: unknown): value is string {
  return typeof value === 'string' && DAY_PATTERN.test(value) && !Number.isNaN(dayNumber(value));
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/** Reads whatever was saved on the device. Malformed entries are dropped. */
export function readActivity(saved: unknown): ActivityLog {
  const log: ActivityLog = {};
  if (typeof saved !== 'object' || saved === null) return log;
  for (const value of Object.values(saved)) {
    if (typeof value !== 'object' || value === null) continue;
    const { day, answers, correct, updatedAt } = value as Record<string, unknown>;
    if (!isDay(day) || !isCount(answers) || !isCount(correct) || correct > answers) continue;
    if (typeof updatedAt !== 'string' || Number.isNaN(Date.parse(updatedAt))) continue;
    log[day] = { day, answers, correct, updatedAt };
  }
  return log;
}

/** The log after one more answer, given at `now`. */
export function addAnswer(log: ActivityLog, result: QuestionResult, now: Date): ActivityLog {
  const day = dayKey(now);
  const previous = Object.hasOwn(log, day) ? log[day] : undefined;
  return {
    ...log,
    [day]: {
      day,
      answers: (previous?.answers ?? 0) + 1,
      correct: (previous?.correct ?? 0) + (result === 'juste' ? 1 : 0),
      updatedAt: now.toISOString(),
    },
  };
}

export type Totals = { answers: number; correct: number; activeDays: number };

export function totals(log: ActivityLog): Totals {
  let answers = 0;
  let correct = 0;
  let activeDays = 0;
  for (const entry of Object.values(log)) {
    answers += entry.answers;
    correct += entry.correct;
    if (entry.answers > 0) activeDays += 1;
  }
  return { answers, correct, activeDays };
}

// ------------------------------------------------------------------------------------------
// XP and levels
// ------------------------------------------------------------------------------------------

export const XP_PER_CORRECT = 10;
/** A wrong answer still earns a little: effort counts. */
export const XP_PER_WRONG = 2;

/** XP earned by `answers` answers, `correct` of them right. */
export function xpFor(answers: number, correct: number): number {
  return correct * XP_PER_CORRECT + (answers - correct) * XP_PER_WRONG;
}

export function totalXp(log: ActivityLog): number {
  const { answers, correct } = totals(log);
  return xpFor(answers, correct);
}

/**
 * THE LEVEL CURVE: the XP needed to go from `level` to `level + 1`.
 * Tune the game here; everything else follows.
 */
export function xpToNextLevel(level: number): number {
  return 100 * level;
}

export type LevelProgress = {
  /** Starts at 1. */
  level: number;
  /** XP earned since reaching this level. */
  xpInLevel: number;
  /** XP needed, from the start of this level, to reach the next one. */
  xpForNext: number;
  /** xpInLevel / xpForNext, from 0 to 1. */
  ratio: number;
};

export function levelFromXp(xp: number): LevelProgress {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (rest >= xpToNextLevel(level)) {
    rest -= xpToNextLevel(level);
    level += 1;
  }
  const xpForNext = xpToNextLevel(level);
  return { level, xpInLevel: rest, xpForNext, ratio: rest / xpForNext };
}

// ------------------------------------------------------------------------------------------
// Streak
// ------------------------------------------------------------------------------------------

export type Streaks = {
  /** Consecutive days with at least one answer, ending today or yesterday. Else 0. */
  current: number;
  /** The longest run of consecutive days ever. */
  best: number;
  /** At least one answer today. */
  activeToday: boolean;
};

export function streaks(log: ActivityLog, now: Date): Streaks {
  const days = Object.values(log)
    .filter((entry) => entry.answers > 0)
    .map((entry) => dayNumber(entry.day))
    .sort((a, b) => a - b);
  const today = dayNumber(dayKey(now));

  let best = 0;
  let run = 0;
  let previous: number | null = null;
  // The run that ends on the last active day; it is the current streak if that day is recent.
  let lastRun = 0;
  for (const day of days) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    lastRun = run;
    previous = day;
  }

  // Yesterday still counts: the day is not over, the streak is not lost yet.
  const alive = previous !== null && today - previous <= 1 && today >= previous;
  return { current: alive ? lastRun : 0, best, activeToday: previous === today };
}

// ------------------------------------------------------------------------------------------
// Chapter mastery
// ------------------------------------------------------------------------------------------

export type ChapterMastery = {
  chapter: Chapter;
  /** Questions of the chapter in the bank. */
  total: number;
  /** Those in Leitner box 4 or 5. */
  mastered: number;
  /** mastered / total, as a whole percentage (0 for an empty chapter). */
  percent: number;
};

export function chapterMastery(
  chapters: Chapter[],
  questions: Question[],
  states: ReviewStates,
): ChapterMastery[] {
  return chapters.map((chapter) => {
    const mine = questions.filter((question) => question.chapter_id === chapter.id);
    const mastered = mine.filter((question) => {
      const state = reviewOf(states, question.id);
      return state !== undefined && isMastered(state);
    }).length;
    return {
      chapter,
      total: mine.length,
      mastered,
      percent: mine.length === 0 ? 0 : Math.round((mastered / mine.length) * 100),
    };
  });
}

// ------------------------------------------------------------------------------------------
// Badges. Derived each time, never stored.
// ------------------------------------------------------------------------------------------

export type BadgeFacts = {
  totals: Totals;
  streaks: Streaks;
  level: number;
  mastery: ChapterMastery[];
};

type BadgeRule = {
  id: string;
  name: string;
  /** What is stamped on the badge. */
  mark: string;
  /** How to get it, in one sentence. */
  how: string;
  unlocked: (facts: BadgeFacts) => boolean;
};

export const BADGE_RULES = [
  {
    id: 'premiere-session',
    name: 'Première session',
    mark: '1re',
    how: 'Réponds à ta première question.',
    unlocked: ({ totals: t }) => t.answers >= 1,
  },
  {
    id: 'serie-3',
    name: '3 jours d’affilée',
    mark: '3 j',
    how: 'Révise 3 jours de suite, une question par jour suffit.',
    unlocked: ({ streaks: s }) => s.best >= 3,
  },
  {
    id: 'serie-7',
    name: '7 jours d’affilée',
    mark: '7 j',
    how: 'Révise 7 jours de suite, une question par jour suffit.',
    unlocked: ({ streaks: s }) => s.best >= 7,
  },
  {
    id: 'cent-justes',
    name: '100 bonnes réponses',
    mark: '100',
    how: 'Donne 100 bonnes réponses au total.',
    unlocked: ({ totals: t }) => t.correct >= 100,
  },
  {
    id: 'chapitre-maitrise',
    name: 'Premier chapitre maîtrisé',
    mark: 'Ch.',
    how: 'Amène toutes les questions d’un chapitre en boîte 4 ou 5.',
    unlocked: ({ mastery }) => mastery.some((m) => m.total > 0 && m.mastered === m.total),
  },
  {
    id: 'niveau-5',
    name: 'Niveau 5',
    mark: 'N5',
    how: 'Atteins le niveau 5.',
    unlocked: ({ level }) => level >= 5,
  },
] as const satisfies readonly BadgeRule[];

export type BadgeId = (typeof BADGE_RULES)[number]['id'];

export type Badge = { id: BadgeId; name: string; mark: string; how: string; unlocked: boolean };

export function badges(facts: BadgeFacts): Badge[] {
  return BADGE_RULES.map(({ id, name, mark, how, unlocked }) => ({
    id,
    name,
    mark,
    how,
    unlocked: unlocked(facts),
  }));
}

// ------------------------------------------------------------------------------------------
// All of it at once, for the screens
// ------------------------------------------------------------------------------------------

export type Progress = {
  xp: number;
  level: LevelProgress;
  streaks: Streaks;
  totals: Totals;
  mastery: ChapterMastery[];
  badges: Badge[];
};

export function computeProgress(input: {
  log: ActivityLog;
  states: ReviewStates;
  chapters: Chapter[];
  questions: Question[];
  now: Date;
}): Progress {
  const xp = totalXp(input.log);
  const level = levelFromXp(xp);
  const facts: BadgeFacts = {
    totals: totals(input.log),
    streaks: streaks(input.log, input.now),
    level: level.level,
    mastery: chapterMastery(input.chapters, input.questions, input.states),
  };
  return {
    xp,
    level,
    streaks: facts.streaks,
    totals: facts.totals,
    mastery: facts.mastery,
    badges: badges(facts),
  };
}
