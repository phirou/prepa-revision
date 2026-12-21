/*
 * ⚠️ DEV PLACEHOLDERS, like sampleQuestions.ts: the chapters the sample questions belong to.
 * Development and tests only: a production build never loads this file (see src/lib/catalog.ts).
 * The real programme is content/catalog.json.
 */
import type { CatalogChapter } from '../lib/types';

const DEV = { filiere: 'mpsi', matiere: 'maths' } as const;

export const sampleChapters: CatalogChapter[] = [
  { id: 'dev-mpsi-maths-ensembles', nom: 'Ensembles', ordre: 1, ...DEV },
  { id: 'dev-mpsi-maths-sommes', nom: 'Sommes', ordre: 2, ...DEV },
  { id: 'dev-mpsi-maths-complexes', nom: 'Nombres complexes', ordre: 3, ...DEV },
  { id: 'dev-mpsi-maths-limites', nom: 'Limites', ordre: 4, ...DEV },
  { id: 'dev-mpsi-maths-derivation', nom: 'Dérivation', ordre: 5, ...DEV },
];
