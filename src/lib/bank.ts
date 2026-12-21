// The question bank: what a session, the home and the progression draw from.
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

/**
 * Every question this build may serve. Production: verified questions only (none yet: they
 * arrive from content/questions/). Development: the dev sample.
 */
export function questionBank(dev: boolean = __DEV__): Question[] {
  return dev ? sampleQuestions : [];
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
