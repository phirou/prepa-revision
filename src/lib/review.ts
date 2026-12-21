// Reviewing drafts chapter by chapter, before they are marked as verified (see CONTENT.md).
// Development only: a production build holds no draft at all (content:build --production
// leaves them out), so there everything below is empty.
import { contentQuestions, isVerifiedQuestion } from './bank';
import { allChapters } from './catalog';
import { isVerified, libraryItems, type LibraryItem } from './library';
import type { CatalogChapter, Question } from './types';

export type ReviewChapter = {
  chapter: CatalogChapter;
  /** Questions not verified yet, in the order of their file. */
  questions: Question[];
  /** How many questions of the chapter are already verified. */
  verifiedQuestions: number;
  /** Fiches and animations not verified yet. */
  items: LibraryItem[];
};

/** The chapters that have something left to check, in programme order. */
export function reviewChapters(
  questions: readonly Question[] = contentQuestions(),
  items: readonly LibraryItem[] = libraryItems(),
  chapters: readonly CatalogChapter[] = allChapters(),
): ReviewChapter[] {
  return chapters
    .map((chapter) => {
      const mine = questions.filter((question) => question.chapter_id === chapter.id);
      const drafts = mine.filter((question) => !isVerifiedQuestion(question));
      return {
        chapter,
        questions: drafts,
        verifiedQuestions: mine.length - drafts.length,
        items: items.filter((item) => item.chapter === chapter.id && !isVerified(item)),
      };
    })
    .filter((entry) => entry.questions.length > 0 || entry.items.length > 0);
}

function count(value: number, word: string): string {
  return `${value} ${word}${value > 1 ? 's' : ''}`;
}

/** "15 questions, 1 fiche et 2 animations à relire". */
export function reviewLabel(entry: ReviewChapter): string {
  const fiches = entry.items.filter((item) => item.kind === 'fiche').length;
  const animations = entry.items.length - fiches;
  const parts = [
    entry.questions.length > 0 ? count(entry.questions.length, 'question') : null,
    fiches > 0 ? count(fiches, 'fiche') : null,
    animations > 0 ? count(animations, 'animation') : null,
  ].filter((part): part is string => part !== null);
  const last = parts.pop();
  return `${parts.length > 0 ? `${parts.join(', ')} et ` : ''}${last} à relire`;
}

/** The command that marks one question (its id), fiche or animation (its slug) as verified. */
export function verifyCommand(id: string): string {
  return `npm run content:verify -- ${id}`;
}

/** The command that marks a whole chapter as verified (it asks for a confirmation first). */
export function verifyChapterCommand(chapterId: string): string {
  return `npm run content:verify -- --chapter ${chapterId}`;
}
