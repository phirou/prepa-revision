// Stands in for src/data/library.generated.ts in every test (moduleNameMapper in package.json),
// so tests never depend on what is in content/ today, nor on content:build having run.
import type { Animation, Fiche, LibraryItem, MathFont } from '../src/lib/library';

export const LIBRARY: LibraryItem[] = [];
export const KATEX_CSS = '.katex{font:normal 1.21em KaTeX_Main,Times New Roman,serif}';
export const KATEX_FONTS: MathFont[] = [
  { family: 'KaTeX_AMS', style: 'normal', weight: '400', file: 'KaTeX_AMS-Regular.woff2' },
];

/** Replaces the library seen by the app. Call with no argument to empty it. */
export function setLibrary(items: LibraryItem[] = []) {
  LIBRARY.splice(0, LIBRARY.length, ...items);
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
