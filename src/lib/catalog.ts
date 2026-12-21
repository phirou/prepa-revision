// The programme: filières, matières and chapters. One source of truth, content/catalog.json,
// read here by the app and by scripts/content (content:check) for the content files.
import catalog from '../../content/catalog.json';
import type { CatalogChapter, Filiere, Matiere } from './types';

export const FILIERES = catalog.filieres as readonly { id: Filiere; label: string }[];
export const MATIERES = catalog.matieres as readonly { id: Matiere; label: string }[];

const matiereRank = new Map<string, number>(MATIERES.map((matiere, index) => [matiere.id, index]));

/** The real chapters, in programme order: matière by matière, then the order of the catalogue. */
const CHAPTERS: CatalogChapter[] = catalog.chapters
  .map((chapter) => ({
    id: chapter.id,
    nom: chapter.title,
    ordre: chapter.order,
    filiere: chapter.filiere as Filiere,
    matiere: chapter.matiere as Matiere,
  }))
  .sort(
    (a, b) =>
      (matiereRank.get(a.matiere) ?? 99) - (matiereRank.get(b.matiere) ?? 99) || a.ordre - b.ordre,
  );

// Dev placeholders (src/data/sampleChapters.ts): development and tests only. The condition is
// resolved when the app is built, so a production bundle does not even contain that file.
let sampleChapters: CatalogChapter[] = [];
if (__DEV__) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  sampleChapters = (require('../data/sampleChapters') as typeof import('../data/sampleChapters'))
    .sampleChapters;
}

/**
 * Every chapter the app knows, in programme order. Production: the catalogue. Development:
 * the dev placeholder chapters too, after the real ones.
 */
export function allChapters(dev: boolean = __DEV__): CatalogChapter[] {
  return dev ? [...CHAPTERS, ...sampleChapters] : CHAPTERS;
}

const byId = new Map(allChapters().map((chapter) => [chapter.id, chapter]));
const rank = new Map(allChapters().map((chapter, index) => [chapter.id, index]));

export function findChapter(chapterId: string): CatalogChapter | undefined {
  return byId.get(chapterId);
}

/** The chapter's name, or its id if the catalogue does not know it. */
export function chapterName(chapterId: string): string {
  return byId.get(chapterId)?.nom ?? chapterId;
}

/** Position in the programme, to sort by; unknown chapters go last. */
export function chapterRank(chapterId: string): number {
  return rank.get(chapterId) ?? Number.MAX_SAFE_INTEGER;
}

export function matiereLabel(matiere: string): string {
  return MATIERES.find((entry) => entry.id === matiere)?.label ?? matiere;
}

export function filiereLabel(filiere: string): string {
  return FILIERES.find((entry) => entry.id === filiere)?.label ?? filiere;
}

/**
 * The filières whose chapters a student revises: the second year builds on the first, so an
 * MP student also revises every MPSI chapter.
 */
export function filieresOf(filiere: Filiere): Filiere[] {
  return filiere === 'mp' ? ['mpsi', 'mp'] : [filiere];
}

/** The chapters of a student's course: their filière(s) and the matières they chose. */
export function chaptersFor(
  filiere: Filiere,
  matieres: readonly Matiere[],
  chapters: readonly CatalogChapter[] = allChapters(),
): CatalogChapter[] {
  const filieres = filieresOf(filiere);
  return chapters.filter(
    (chapter) => filieres.includes(chapter.filiere) && matieres.includes(chapter.matiere),
  );
}
