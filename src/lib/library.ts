// The Bibliothèque: revision sheets (fiches) and interactive animations written and checked by
// hand in content/ (see CONTENT.md). `npm run content:build` turns them into
// src/data/library.generated.ts; this module is the only one that reads it.
import { KATEX_CSS, KATEX_FONTS, LIBRARY } from '../data/library.generated';
import { sampleChapters } from '../data/sampleChapters';
import { buildSession, isMastered, reviewOf, type ReviewStates } from './scheduler';
import type { Chapter, Question } from './types';
import { sitePath } from './webBase';

export type LicenceKind = 'own' | 'CC0' | 'CC-BY' | 'CC-BY-SA' | 'Licence Ouverte';

type ItemBase = {
  slug: string;
  title: string;
  /** A chapter id (src/data/sampleChapters.ts). */
  chapter: string;
  summary: string;
  source: string;
  /** As written in the header ("CC-BY 4.0"). */
  licence: string;
  licenceKind: LicenceKind;
  author: string;
  /** Checked by a person. A draft is never shown in production. */
  verified: boolean;
  verifiedBy: string | null;
  /** YYYY-MM-DD. */
  verifiedAt: string | null;
};

export type Fiche = ItemBase & {
  kind: 'fiche';
  /** Pre-rendered at build time: Markdown to HTML, LaTeX to MathML. Raw HTML is never let through. */
  html: string;
};

export type Animation = ItemBase & {
  kind: 'animation';
  /** Width / height, or null to fill the screen. */
  aspect: number | null;
};

export type LibraryItem = Fiche | Animation;

/** A KaTeX font face (file in public/katex/fonts/, copied there by content:build). */
export type MathFont = { family: string; style: string; weight: string; file: string };

/** KaTeX's layout rules, without the font faces (see mathFonts.ts). */
export const katexCss: string = KATEX_CSS;
export const mathFonts: readonly MathFont[] = KATEX_FONTS;
export type LibraryKind = LibraryItem['kind'];

/** Shown to the user: checked by someone who signed and dated it. */
export function isVerified(item: LibraryItem): boolean {
  return item.verified && Boolean(item.verifiedBy) && Boolean(item.verifiedAt);
}

/**
 * What the app may show. Production: verified items only. Development: drafts too, so they can
 * be checked in the app before being marked as verified (they carry a "Brouillon" badge).
 */
export function visibleItems(items: readonly LibraryItem[], dev: boolean): LibraryItem[] {
  return items.filter((item) => dev || isVerified(item));
}

const chapterOrder = new Map(sampleChapters.map((chapter) => [chapter.id, chapter.ordre]));

function byChapterThenTitle(a: LibraryItem, b: LibraryItem): number {
  const order = (chapterOrder.get(a.chapter) ?? 999) - (chapterOrder.get(b.chapter) ?? 999);
  return order || a.title.localeCompare(b.title, 'fr');
}

/** The items this build may show, in programme order. */
export function libraryItems(): LibraryItem[] {
  return visibleItems(LIBRARY, __DEV__).sort(byChapterThenTitle);
}

/** True when this build has at least one fiche: then the maths fonts are worth loading. */
export function hasFiches(): boolean {
  return libraryItems().some((item) => item.kind === 'fiche');
}

export function findItem(kind: LibraryKind, slug: string): LibraryItem | undefined {
  return libraryItems().find((item) => item.kind === kind && item.slug === slug);
}

/** Verified items of a chapter, for the links from the rest of the app (never a draft). */
export function verifiedItems(chapterId: string, kind?: LibraryKind): LibraryItem[] {
  return libraryItems().filter(
    (item) => isVerified(item) && item.chapter === chapterId && (!kind || item.kind === kind),
  );
}

/** The chapters that have at least one item, in programme order. */
export function chaptersWithItems(items: readonly LibraryItem[]): Chapter[] {
  return sampleChapters.filter((chapter) => items.some((item) => item.chapter === chapter.id));
}

export function chapterName(chapterId: string): string {
  return sampleChapters.find((chapter) => chapter.id === chapterId)?.nom ?? chapterId;
}

/** Licences that require the author and the source to be credited next to the item. */
export function needsAttribution(item: LibraryItem): boolean {
  return (
    item.licenceKind === 'CC-BY' ||
    item.licenceKind === 'CC-BY-SA' ||
    item.licenceKind === 'Licence Ouverte'
  );
}

/** "Auteur, source, licence", for the items that require it; null otherwise. */
export function attributionOf(item: LibraryItem): string | null {
  if (!needsAttribution(item)) return null;
  return `${item.author}. Source : ${item.source}. Licence ${item.licence}.`;
}

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/** "2026-12-20" → "20 décembre 2026". */
export function formatDate(isoDay: string): string {
  const [year, month, day] = isoDay.split('-').map(Number);
  if (!year || !month || !day || month > 12) return isoDay;
  return `${day === 1 ? '1er' : day} ${MONTHS[month - 1]} ${year}`;
}

/** Report key for "Signaler une erreur" on an item (reports.question_id is free text). */
export function reportKey(item: LibraryItem): string {
  return `library:${item.slug}`;
}

/**
 * Where the site serves an animation page (copied there by content:build), for the page the
 * user is on: at the root in dev, under /prepa-revision on GitHub Pages.
 */
export function animationUrl(slug: string, pathname?: string): string {
  return sitePath(`/content/animations/${slug}.html`, pathname);
}

/**
 * The chapter the user is working on: the one of the next question a session would serve; if
 * there is none, the first chapter not mastered yet. Null when everything is mastered.
 */
export function currentChapterId(
  questions: Question[],
  chapters: Chapter[],
  states: ReviewStates,
  now: Date,
): string | null {
  const next = buildSession(questions, states, now, 1)[0];
  if (next) return next.chapter_id;
  const ordered = [...chapters].sort((a, b) => a.ordre - b.ordre);
  const open = ordered.find((chapter) =>
    questions.some((question) => {
      if (question.chapter_id !== chapter.id) return false;
      const state = reviewOf(states, question.id);
      return !state || !isMastered(state);
    }),
  );
  return open?.id ?? null;
}

/** Below this width, a page made for a phone starts to wrap its buttons and labels. */
const PHONE_WIDTH = 420;

/**
 * The size of an animation's frame in the space available.
 * - Wide or square (16:9, 1:1): as large as possible at its aspect ratio (width / height).
 * - Tall (9:16, 3:4): a page made for a phone, which scrolls inside its frame. It gets all the
 *   height, and the whole width on a phone; on a wider screen, a phone's width rather than a
 *   sliver at the exact ratio, which would squeeze its layout.
 * - No aspect: all the space.
 */
export function fitFrame(
  space: { width: number; height: number },
  aspect: number | null,
): { width: number; height: number } {
  if (!aspect) return { width: space.width, height: space.height };
  if (aspect < 1) {
    const width = Math.min(space.width, Math.max(space.height * aspect, PHONE_WIDTH));
    return { width: Math.floor(width), height: Math.floor(space.height) };
  }
  const width = Math.min(space.width, space.height * aspect);
  return { width: Math.floor(width), height: Math.floor(width / aspect) };
}
