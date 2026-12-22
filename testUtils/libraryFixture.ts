// Stands in for src/data/library.generated.ts in every test (moduleNameMapper in package.json),
// so tests never depend on what is in content/ today, nor on content:build having run.
import type { Animation, Fiche, LibraryItem, MathFont } from '../src/lib/library';
import type { Question } from '../src/lib/types';

export const LIBRARY: LibraryItem[] = [];
/** Empty by default: the app then falls back on its dev sample, as in local development. */
export const QUESTIONS: Question[] = [];
export const KATEX_CSS = '.katex{font:normal 1.21em KaTeX_Main,Times New Roman,serif}';
export const KATEX_FONTS: MathFont[] = [
  { family: 'KaTeX_AMS', style: 'normal', weight: '400', file: 'KaTeX_AMS-Regular.woff2' },
];

/** Replaces the library seen by the app. Call with no argument to empty it. */
export function setLibrary(items: LibraryItem[] = []) {
  LIBRARY.splice(0, LIBRARY.length, ...items);
}

/** Replaces the questions of content/questions/ seen by the app. No argument: none. */
export function setQuestions(questions: Question[] = []) {
  QUESTIONS.splice(0, QUESTIONS.length, ...questions);
}

/** A verified QCM, as content:build writes it in the index. */
export function contentQuestion(overrides: Partial<Question> = {}): Question {
  return {
    id: 'mpsi.maths.nombres-complexes-q01',
    chapter_id: 'mpsi.maths.nombres-complexes',
    type: 'qcm',
    enonce: 'Quel est le module de 1 + i ?',
    choices: [
      { texte: '√2', correct: true },
      { texte: '2', correct: false, error_type: 'oublie la racine' },
    ],
    explication: 'On calcule √(1² + 1²).',
    difficulte: 1,
    statut: 'valide',
    source: 'Écrit par Léo',
    licence: 'own',
    verified: true,
    verifiedBy: 'Léo',
    verifiedAt: '2026-12-20',
    ...overrides,
  };
}

/** The same question before anyone checked it. */
export function draftQuestion(question: Question): Question {
  return { ...question, statut: 'a_valider', verified: false, verifiedBy: null, verifiedAt: null };
}

const VERIFIED = {
  source: 'Écrit par Léo',
  licence: 'own',
  licenceKind: 'own',
  author: 'Léo',
  verified: true,
  verifiedBy: 'Léo',
  verifiedAt: '2026-12-20',
} as const;

export function fiche(overrides: Partial<Fiche> = {}): Fiche {
  return {
    kind: 'fiche',
    slug: 'module',
    title: 'Le module',
    chapter: 'dev-mpsi-maths-complexes',
    summary: 'Définition et propriétés.',
    html: '<p>Pour <math><mi>z</mi></math>, le module.</p>',
    ...VERIFIED,
    ...overrides,
  };
}

export function animation(overrides: Partial<Animation> = {}): Animation {
  return {
    kind: 'animation',
    slug: 'cercle',
    title: 'Le cercle unité',
    chapter: 'dev-mpsi-maths-complexes',
    summary: 'Fais tourner le point.',
    aspect: 16 / 9,
    ...VERIFIED,
    ...overrides,
  };
}

export function draft<T extends LibraryItem>(item: T): T {
  return { ...item, verified: false, verifiedBy: null, verifiedAt: null };
}
