// Leitner spaced repetition (PRODUCT.md §5).
// Pure functions only: anything that needs the current time takes `now` as an argument.
import type { QuestionResult } from './session';
import type { Question } from './types';

export type Box = 1 | 2 | 3 | 4 | 5;

/** One question's review state. Mirrors the `reviews` table in PRODUCT.md §4. */
export type ReviewState = {
  box: Box;
  /** ISO date-time from which the question is due again. */
  dueAt: string;
  lastResult: QuestionResult;
  seenCount: number;
};

/** Review states keyed by question id. A question with no entry has never been seen. */
export type ReviewStates = Record<string, ReviewState>;

/** Days to wait before the next review, per box. Indicative: to tune with testers. */
export const INTERVAL_DAYS: Record<Box, number> = { 1: 0, 2: 2, 3: 4, 4: 8, 5: 16 };

/** Default number of questions in a session. Indicative: to tune with testers. */
export const SESSION_SIZE = 10;

/** The saved state of a question, or undefined if it has never been seen. */
export function reviewOf(states: ReviewStates, questionId: string): ReviewState | undefined {
  return Object.hasOwn(states, questionId) ? states[questionId] : undefined;
}

/**
 * Start of the local day, `days` days after `now`. Reviews are scheduled by day, not by
 * hour: a question due "in 2 days" is due from the first minute of that day.
 */
function startOfDayAfter(now: Date, days: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
}

/**
 * The new state of a question after an answer.
 * Correct ("juste", or "Je savais" on a question de cours): up one box, capped at 5.
 * Wrong ("a_revoir", or "Je ne savais pas"): back to box 1, due today.
 */
export function grade(
  previous: ReviewState | undefined,
  result: QuestionResult,
  now: Date,
): ReviewState {
  const box = result === 'juste' ? (Math.min((previous?.box ?? 1) + 1, 5) as Box) : 1;
  return {
    box,
    dueAt: startOfDayAfter(now, INTERVAL_DAYS[box]).toISOString(),
    lastResult: result,
    seenCount: (previous?.seenCount ?? 0) + 1,
  };
}

export function isDue(state: ReviewState, now: Date): boolean {
  return Date.parse(state.dueAt) <= now.getTime();
}

/** "Maîtrisé" = box 4 or 5. */
export function isMastered(state: ReviewState): boolean {
  return state.box >= 4;
}

/** The questions that have been seen and are due again, most overdue first. */
function dueQuestions(questions: Question[], states: ReviewStates, now: Date): Question[] {
  const due: { question: Question; state: ReviewState }[] = [];
  for (const question of questions) {
    const state = reviewOf(states, question.id);
    if (state && isDue(state, now)) due.push({ question, state });
  }
  return due
    .sort(
      (a, b) => Date.parse(a.state.dueAt) - Date.parse(b.state.dueAt) || a.state.box - b.state.box,
    )
    .map((entry) => entry.question);
}

/** How many questions are due for review at `now` (never-seen questions do not count). */
export function countDue(questions: Question[], states: ReviewStates, now: Date): number {
  return dueQuestions(questions, states, now).length;
}

/**
 * Up to `size` questions for a session: the due ones first (most overdue first, weakest box
 * first on a tie), then never-seen ones in bank order. Seen questions that are not due yet
 * are left out.
 */
export function buildSession(
  questions: Question[],
  states: ReviewStates,
  now: Date,
  size: number = SESSION_SIZE,
): Question[] {
  const fresh = questions.filter((question) => reviewOf(states, question.id) === undefined);
  return [...dueQuestions(questions, states, now), ...fresh].slice(0, Math.max(0, size));
}
