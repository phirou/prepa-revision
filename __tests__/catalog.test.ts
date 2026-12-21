// The real programme: content/catalog.json, read by the app (src/lib/catalog.ts) and by the
// content scripts (scripts/content/lib.js).
import catalogFile from '../content/catalog.json';
import { allChapters, chapterName, chaptersFor, filieresOf } from '../src/lib/catalog';

// Node modules and the CommonJS content script (the project has no Node type definitions).
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const content = require('../scripts/content/lib');
/* eslint-enable @typescript-eslint/no-require-imports */

type Problem = { level: 'error' | 'warning'; file: string; message: string };

describe('content/catalog.json', () => {
  test('passes its own check: unique ids, all of the form filière.matière.nom', () => {
    const { catalog, problems } = content.readCatalog();
    expect(problems).toEqual([]);
    expect(catalog.chapters).toHaveLength(catalogFile.chapters.length);

    const ids = catalogFile.chapters.map((chapter) => chapter.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const chapter of catalogFile.chapters) {
      expect(chapter.id).toMatch(
        /^(mpsi|mp)\.(maths|physique|si|anglais)\.[a-z0-9]+(-[a-z0-9]+)*$/,
      );
      expect(chapter.id.startsWith(`${chapter.filiere}.${chapter.matiere}.`)).toBe(true);
      expect(chapter.title.trim()).not.toBe('');
    }
  });

  test('has the four matières and the two filières', () => {
    expect(catalogFile.filieres.map((filiere) => filiere.id)).toEqual(['mpsi', 'mp']);
    expect(catalogFile.matieres.map((matiere) => matiere.id)).toEqual([
      'maths',
      'physique',
      'si',
      'anglais',
    ]);
    for (const matiere of catalogFile.matieres) {
      expect(catalogFile.chapters.some((chapter) => chapter.matiere === matiere.id)).toBe(true);
    }
  });

  test('a broken catalogue is reported, in French, with what is wrong', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-'));
    fs.mkdirSync(path.join(root, 'content'));
    const chapter = {
      id: 'mpsi.maths.suites',
      filiere: 'mpsi',
      matiere: 'maths',
      title: 'Suites',
      order: 1,
    };
    fs.writeFileSync(
      path.join(root, 'content/catalog.json'),
      JSON.stringify({
        filieres: [{ id: 'mpsi', label: 'MPSI' }],
        matieres: [{ id: 'maths', label: 'Maths' }],
        chapters: [
          chapter,
          chapter, // twice
          { ...chapter, id: 'Suites réelles' }, // not an id
          { ...chapter, id: 'mp.maths.reduction' }, // filière not listed, and not its own
          { ...chapter, id: 'mpsi.maths.limites', title: '' },
        ],
      }),
    );
    const { catalog, problems } = content.readCatalog(root);
    fs.rmSync(root, { recursive: true, force: true });

    const messages = (problems as Problem[]).map((problem) => problem.message).join('\n');
    expect(catalog.chapters.map((entry: { id: string }) => entry.id)).toEqual([
      'mpsi.maths.suites',
    ]);
    expect(messages).toContain('chapitre « mpsi.maths.suites » : identifiant écrit deux fois');
    expect(messages).toContain('chapitre « Suites réelles » : l’identifiant doit être de la forme');
    expect(messages).toContain('chapitre « mp.maths.reduction » : filière « mp » inconnue');
    expect(messages).toContain('chapitre « mpsi.maths.limites » : « title » manquant ou vide');
    expect(
      (problems as Problem[]).every((problem) => problem.file === 'content/catalog.json'),
    ).toBe(true);
  });
});

describe('the chapters the app knows', () => {
  test('production: the catalogue only, no dev placeholder', () => {
    const chapters = allChapters(false);
    expect(chapters).toHaveLength(catalogFile.chapters.length);
    expect(chapters.some((chapter) => chapter.id.startsWith('dev-'))).toBe(false);
  });

  test('development: the dev placeholders too, after the real chapters', () => {
    const chapters = allChapters(true);
    expect(chapters.length).toBeGreaterThan(catalogFile.chapters.length);
    expect(chapters[chapters.length - 1].id).toMatch(/^dev-/);
    expect(chapters[0].id).toBe('mpsi.maths.raisonnement-ensembles');
  });

  test('keeps the order of the programme, matière by matière', () => {
    const maths = allChapters(false).filter((chapter) => chapter.matiere === 'maths');
    expect(maths.map((chapter) => chapter.ordre)).toEqual(maths.map((_, index) => index + 1));
    expect(maths[maths.length - 1].id).toBe('mp.maths.topologie-evn');
    expect(chapterName('mpsi.maths.nombres-complexes')).toBe('Nombres complexes');
    expect(chapterName('inconnu')).toBe('inconnu');
  });

  test('an MP student revises the MPSI chapters and the MP ones', () => {
    const real = allChapters(false);
    expect(filieresOf('mp')).toEqual(['mpsi', 'mp']);
    expect(filieresOf('mpsi')).toEqual(['mpsi']);

    const mp = chaptersFor('mp', ['maths'], real).map((chapter) => chapter.id);
    expect(mp).toContain('mpsi.maths.nombres-complexes');
    expect(mp).toContain('mp.maths.reduction');

    const mpsi = chaptersFor('mpsi', ['maths'], real).map((chapter) => chapter.id);
    expect(mpsi).toContain('mpsi.maths.nombres-complexes');
    expect(mpsi.some((id) => id.startsWith('mp.'))).toBe(false);
  });

  test('only the chosen matières are kept', () => {
    const real = allChapters(false);
    const chosen = chaptersFor('mpsi', ['physique', 'anglais'], real);
    expect(new Set(chosen.map((chapter) => chapter.matiere))).toEqual(
      new Set(['physique', 'anglais']),
    );
    expect(chaptersFor('mpsi', [], real)).toEqual([]);
  });
});
