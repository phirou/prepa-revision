// The question bank: what a session, the home and the progression draw from. The questions are
// written and checked by hand in content/questions/ (see CONTENT.md); `npm run content:build`
// turns them into src/data/library.generated.ts, and this module is the only one that reads it.
import { QUESTIONS } from '../data/library.generated';
import { allChapters } from './catalog';
import type { CatalogChapter, Question } from './types';

// Dev placeholders (src/data/sampleQuestions.ts): development and tests only, so that the
// revision loop can be tried with no real content. Never in a production bundle (see catalog.ts).
let sampleQuestions: Question[] = [];
if (__DEV__) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  sampleQuestions = (require('../data/sampleQuestions') as typeof import('../data/sampleQuestions'))
    .sampleQuestions;
}

/** Checked by a person, who signed and dated it. */
export function isVerifiedQuestion(question: Question): boolean {
  return question.verified === true && Boolean(question.verifiedBy) && Boolean(question.verifiedAt);
}

/**
 * What the app may serve. Production: verified questions only. Development: drafts too, so
 * they can be tried in a session before being marked as verified (they carry a "Brouillon"
 * badge).
 */
export function servedQuestions(questions: readonly Question[], dev: boolean): Question[] {
  return questions.filter((question) => dev || isVerifiedQuestion(question));
}

/**
 * Every question of content/questions/ that is in this build, drafts included (a production
 * build has no draft). For the review screen; a session uses questionBank().
 */
export function contentQuestions(): Question[] {
  return QUESTIONS;
}

/**
 * Every question this build may serve, in programme order. In development, while
 * content/questions/ is still empty, the dev sample stands in so the revision loop can be tried.
 */
export function questionBank(dev: boolean = __DEV__): Question[] {
  const served = servedQuestions(QUESTIONS, dev);
  return dev && served.length === 0 ? sampleQuestions : served;
}

/** True when this build has formulas to draw in its questions: the maths fonts are worth loading. */
export function hasRenderedQuestions(): boolean {
  return questionBank().some(
    (question) =>
      Boolean(question.enonceHtml) ||
      Boolean(question.explicationHtml) ||
      question.choices.some((choice) => Boolean(choice.html)),
  );
}

export type Bank = {
  /** In the order they are introduced to a new user. */
  questions: Question[];
  /** The chapters that have at least one of these questions, in programme order. */
  chapters: CatalogChapter[];
};

/**
 * The bank, with the chapters it covers. A question of a chapter the catalogue does not know
 * is left out: it could be shown nowhere in the progression.
 */
export function buildBank(
  questions: readonly Question[] = questionBank(),
  chapters: readonly CatalogChapter[] = allChapters(),
): Bank {
  const known = new Set(chapters.map((chapter) => chapter.id));
  const kept = questions.filter((question) => known.has(question.chapter_id));
  const used = new Set(kept.map((question) => question.chapter_id));
  return { questions: kept, chapters: chapters.filter((chapter) => used.has(chapter.id)) };
}
