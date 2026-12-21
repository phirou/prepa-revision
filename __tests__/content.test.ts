// The library content pipeline (scripts/content/lib.js): format, check, build, templates.
import { sampleChapters } from '../src/data/sampleChapters';
import { isVerified, visibleItems } from '../src/lib/library';
import { animation, draft, fiche } from '../testUtils/libraryFixture';

// Node modules and the CommonJS content script (the project has no Node type definitions).
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const content = require('../scripts/content/lib');
/* eslint-enable @typescript-eslint/no-require-imports */

const CHAPTERS = sampleChapters.map((chapter) => chapter.id);

type Problem = { level: 'error' | 'warning'; file: string; message: string };

const HEADER = {
  title: 'Le module',
  chapter: 'dev-mpsi-maths-complexes',
  summary: 'Définition et propriétés.',
  source: 'Écrit par Léo',
  licence: 'own',
  author: 'Léo',
  verified: true,
  verified_by: 'Léo',
  verified_at: '2026-12-20',
};

function ficheEntry(slug = 'module', data: Record<string, unknown> = HEADER, body = 'Pour $z$.') {
  return {
    kind: 'fiche',
    slug,
    file: `content/fiches/${slug}.md`,
    data,
    parseError: null,
    body,
  };
}

function animationEntry(
  slug = 'cercle',
  data: Record<string, unknown> | null = { ...HEADER, aspect: '16:9' },
  html: string | null = '<html><body>ok</body></html>',
) {
  return {
    kind: 'animation',
    slug,
    file: `content/animations/${slug}.html`,
    htmlFile: `content/animations/${slug}.html`,
    metaFile: `content/animations/${slug}.meta.json`,
    data,
    parseError: null,
    html,
    hasMeta: data !== null,
  };
}

function errorsOf(entries: object[]): string[] {
  const { problems } = content.validate(entries, CHAPTERS);
  return (problems as Problem[])
    .filter((problem) => problem.level === 'error')
    .map((problem) => `${problem.file} : ${problem.message}`);
}

describe('content:check', () => {
  test('accepts a valid fiche and a valid animation', () => {
    const { problems, items } = content.validate([ficheEntry(), animationEntry()], CHAPTERS);
    expect(problems).toEqual([]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      kind: 'fiche',
      slug: 'module',
      licenceKind: 'own',
      verifiedBy: 'Léo',
      verifiedAt: '2026-12-20',
    });
    expect(items[1]).toMatchObject({ kind: 'animation', aspect: 16 / 9 });
  });

  test('accepts a draft without verified_by', () => {
    const header = { ...HEADER, verified: false, verified_by: '', verified_at: '' };
    expect(errorsOf([ficheEntry('module', header)])).toEqual([]);
  });

  test('a fresh draft with no summary yet passes, with a warning; a verified one does not', () => {
    const draftHeader = {
      ...HEADER,
      summary: '',
      verified: false,
      verified_by: '',
      verified_at: '',
    };
    const { items, problems } = content.validate([ficheEntry('module', draftHeader)], CHAPTERS);
    expect(items).toHaveLength(1);
    expect((problems as Problem[]).map((problem) => problem.level)).toEqual(['warning']);
    expect(errorsOf([ficheEntry('module', { ...HEADER, summary: '' })])).toEqual([
      'content/fiches/module.md : champ « summary » vide : écris le résumé avant de passer verified: true',
    ]);
  });

  test('rejects a missing licence, with the file name', () => {
    const { licence, ...header } = HEADER;
    void licence;
    expect(errorsOf([ficheEntry('module', header)])).toEqual([
      'content/fiches/module.md : licence manquante (licences acceptées : own, CC0, CC-BY, CC-BY-SA, Licence Ouverte)',
    ]);
  });

  test.each([
    ['CC-BY-NC 4.0', 'NC'],
    ['CC BY-NC-SA 4.0', 'NC'],
    ['CC-BY-ND', 'ND'],
    ['annales', 'concours'],
    ['Annales Mines-Ponts 2023', 'concours'],
    ['Tous droits réservés', 'tous droits réservés'],
    ['MIT', 'non autorisée'],
  ])('rejects the licence "%s"', (licence, reason) => {
    const errors = errorsOf([ficheEntry('module', { ...HEADER, licence })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('content/fiches/module.md');
    expect(errors[0]).toContain(reason);
  });

  test.each([
    ['own', 'own'],
    ['CC0', 'CC0'],
    ['CC0 1.0', 'CC0'],
    ['CC-BY', 'CC-BY'],
    ['CC BY 4.0', 'CC-BY'],
    ['cc-by-sa 4.0', 'CC-BY-SA'],
    ['Licence Ouverte 2.0', 'Licence Ouverte'],
  ])('accepts the licence "%s"', (licence, kind) => {
    expect(content.checkLicence(licence)).toEqual({ ok: true, kind });
  });

  test('rejects contest papers given as the source', () => {
    const errors = errorsOf([ficheEntry('module', { ...HEADER, source: 'Annales CCINP 2024' })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('concours');
  });

  test('rejects an unknown chapter and lists the known ones', () => {
    const errors = errorsOf([ficheEntry('module', { ...HEADER, chapter: 'mpsi-maths-topologie' })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('chapitre « mpsi-maths-topologie » inconnu');
    expect(errors[0]).toContain('dev-mpsi-maths-complexes');
  });

  test('a chapter written under the wrong filière gets a "did you mean", never a silent guess', () => {
    const catalog = ['mpsi.maths.series-numeriques', 'mpsi.maths.derivation', 'mp.maths.reduction'];
    const check = (chapter: string) =>
      content.validate([ficheEntry('module', { ...HEADER, chapter })], catalog);

    const wrongYear = check('mp.maths.series-numeriques');
    expect(wrongYear.items).toEqual([]); // not imported under the guessed chapter
    expect(wrongYear.problems[0].message).toContain(
      'chapitre « mp.maths.series-numeriques » inconnu',
    );
    expect(wrongYear.problems[0].message).toContain(
      'Tu voulais dire « mpsi.maths.series-numeriques » ?',
    );
    expect(check('mpsi.maths.reduction').problems[0].message).toContain(
      'Tu voulais dire « mp.maths.reduction » ?',
    );
    expect(content.suggestChapter('mpsi.maths.inconnu', catalog)).toBeNull();
    // No twin: the chapters of the same filière and matière are listed instead.
    expect(check('mpsi.maths.inconnu').problems[0].message).toContain(
      'Chapitres possibles : mpsi.maths.series-numeriques, mpsi.maths.derivation',
    );
  });

  test('rejects a slug used twice, even by a fiche and an animation', () => {
    const errors = errorsOf([ficheEntry('module'), animationEntry('module')]);
    expect(errors).toEqual([
      'content/animations/module.html : le nom « module » est déjà pris par content/fiches/module.md : chaque fiche et chaque animation doit avoir un nom unique',
    ]);
  });

  test('rejects verified: true without verified_by, and without verified_at', () => {
    const noBy = errorsOf([ficheEntry('module', { ...HEADER, verified_by: '' })]);
    expect(noBy).toHaveLength(1);
    expect(noBy[0]).toContain('verified: true sans « verified_by »');

    const { verified_at: at, ...header } = HEADER;
    void at;
    const noAt = errorsOf([ficheEntry('module', header)]);
    expect(noAt).toHaveLength(1);
    expect(noAt[0]).toContain('verified: true sans « verified_at »');
  });

  test('rejects a missing "verified" and an impossible date', () => {
    const { verified, ...header } = HEADER;
    void verified;
    expect(errorsOf([ficheEntry('module', header)])[0]).toContain('champ « verified » manquant');
    expect(errorsOf([ficheEntry('module', { ...HEADER, verified_at: '2026-02-31' })])[0]).toContain(
      'date « 2026-02-31 » invalide',
    );
  });

  test('rejects an animation with no header, or a header with no page', () => {
    expect(errorsOf([animationEntry('cercle', null)])).toContain(
      'content/animations/cercle.html : fichier content/animations/cercle.meta.json manquant (l’en-tête de l’animation)',
    );
    expect(errorsOf([animationEntry('cercle', undefined, null)])).toContain(
      'content/animations/cercle.meta.json : fichier content/animations/cercle.html manquant (la page de l’animation)',
    );
  });

  test('rejects a slug that is not lowercase-with-dashes, and a bad aspect', () => {
    expect(errorsOf([ficheEntry('Le_Module')])[0]).toContain(
      'nom de fichier « Le_Module » invalide',
    );
    expect(errorsOf([animationEntry('cercle', { ...HEADER, aspect: 'large' })])[0]).toContain(
      'aspect « large » invalide',
    );
  });

  test('rejects invalid LaTeX, with the file name', () => {
    const errors = errorsOf([ficheEntry('module', HEADER, 'Soit $\\frac{1}{$.')]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^content\/fiches\/module\.md : formule LaTeX invalide/);
  });

  test('warns on external URLs in an animation, except the two CDNs', () => {
    const html = `<script src="https://cdn.jsdelivr.net/npm/d3@7"></script>
      <script src="https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.9.0/p5.min.js"></script>
      <svg xmlns="http://www.w3.org/2000/svg"></svg>
      <link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">
      <img src="//tracker.example.com/pixel.gif">`;
    const { problems, items } = content.validate(
      [animationEntry('cercle', undefined, html)],
      CHAPTERS,
    );
    expect(items).toHaveLength(1);
    expect((problems as Problem[]).map((problem) => [problem.level, problem.message])).toEqual([
      [
        'warning',
        'adresse externe « fonts.googleapis.com » : seuls cdnjs.cloudflare.com et cdn.jsdelivr.net sont autorisés, elle sera bloquée dans l’app',
      ],
      [
        'warning',
        'adresse externe « tracker.example.com » : seuls cdnjs.cloudflare.com et cdn.jsdelivr.net sont autorisés, elle sera bloquée dans l’app',
      ],
    ]);
  });

  test('reads the chapters from content/catalog.json', () => {
    const chapters = content.readChapters();
    expect(chapters).toContain('mpsi.maths.nombres-complexes');
    expect(chapters).toContain('mp.maths.reduction');
    expect(chapters.some((id: string) => id.startsWith('dev-'))).toBe(false);
  });

  test('the content committed in content/ passes the check', () => {
    const { problems } = content.check();
    expect((problems as Problem[]).filter((problem) => problem.level === 'error')).toEqual([]);
  });
});

describe('front-matter', () => {
  test('reads strings, booleans, comments and quotes', () => {
    const parsed = content.parseFrontMatter(
      '---\n# a comment\ntitle: "Le « module » : définition"\nchapter: dev-mpsi-maths-sommes  # Sommes\nverified: false\nverified_by: \'\'\n---\n\nCorps.\n',
    );
    expect(parsed.data).toEqual({
      title: 'Le « module » : définition',
      chapter: 'dev-mpsi-maths-sommes',
      verified: false,
      verified_by: '',
    });
    expect(parsed.body.trim()).toBe('Corps.');
  });

  test('says what is wrong with a broken header', () => {
    expect(content.parseFrontMatter('title: x\n').error).toContain('« --- »');
    expect(content.parseFrontMatter('---\ntitle x\n---\n').error).toContain('ligne 2');
  });
});

describe('fiche rendering', () => {
  test('LaTeX becomes KaTeX HTML (drawn with its fonts) plus MathML for screen readers', () => {
    const html = content.renderFiche('Soit $z \\in \\mathbb{C}$.\n\n$$|z| = \\sqrt{a^2 + b^2}$$\n');
    expect(html).toContain('class="katex-html"');
    expect(html).toContain('class="katex-display"');
    expect(html).toContain('mathbb'); // ℂ drawn in KaTeX_AMS, not a plain C
    expect(html).toContain('<math');
    expect(html).toContain('display="block"');
    expect(html).not.toContain('$');
  });

  test('raw HTML is shown as text, never interpreted; \\$ writes a dollar', () => {
    const html = content.renderFiche('<script>alert(1)</script> Prix : 3 \\$.');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('3 $.');
  });

  test('links open outside the app; remote images are not rendered', () => {
    const html = content.renderFiche(
      '[cours](https://example.org) ![x](https://example.org/a.png)',
    );
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain('<img');
  });
});

describe('content:build', () => {
  let root: string;

  function write(file: string, text: string) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'library-'));
    write('content/catalog.json', fs.readFileSync('content/catalog.json', 'utf8'));
    const header = (verified: boolean) =>
      `---\ntitle: T\nchapter: mpsi.maths.nombres-complexes\nsummary: S\nsource: Léo\nlicence: own\nauthor: Léo\nverified: ${verified}\nverified_by: ${verified ? 'Léo' : '""'}\nverified_at: ${verified ? '2026-12-20' : '""'}\n---\nCorps $x$.\n`;
    write('content/fiches/verifiee.md', header(true));
    write('content/fiches/brouillon.md', header(false));
    const meta = (verified: boolean) =>
      JSON.stringify({
        ...HEADER,
        chapter: 'mpsi.maths.nombres-complexes',
        verified,
        verified_by: verified ? 'Léo' : '',
        verified_at: verified ? '2026-12-20' : '',
      });
    write('content/animations/anim-verifiee.html', '<html><head></head><body>ok</body></html>');
    write('content/animations/anim-verifiee.meta.json', meta(true));
    write('content/animations/anim-brouillon.html', '<p>brouillon</p>');
    write('content/animations/anim-brouillon.meta.json', meta(false));
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  function slugsInIndex(): string[] {
    const index = fs.readFileSync(path.join(root, 'src/data/library.generated.ts'), 'utf8');
    return [...index.matchAll(/"slug": "([^"]+)"/g)].map((match) => match[1]).sort();
  }

  test('production: drafts are left out of the index and of the served pages', () => {
    content.build({ root, production: true });
    expect(slugsInIndex()).toEqual(['anim-verifiee', 'verifiee']);
    expect(fs.readdirSync(path.join(root, 'public/content/animations'))).toEqual([
      'anim-verifiee.html',
    ]);
  });

  test('development: drafts are in, to be checked in the app', () => {
    content.build({ root, production: false });
    expect(slugsInIndex()).toEqual(['anim-brouillon', 'anim-verifiee', 'brouillon', 'verifiee']);
    expect(fs.readdirSync(path.join(root, 'public/content/animations')).sort()).toEqual([
      'anim-brouillon.html',
      'anim-verifiee.html',
    ]);
  });

  test('KaTeX styles and fonts are served by the app itself, never from a CDN', () => {
    content.build({ root, production: true });
    const index = fs.readFileSync(path.join(root, 'src/data/library.generated.ts'), 'utf8');
    expect(index).toContain('export const KATEX_CSS');
    expect(index).toContain('export const KATEX_FONTS');
    expect(index).not.toContain('@font-face{'); // declared at runtime, see src/lib/mathFonts.ts
    const fonts = fs.readdirSync(path.join(root, 'public/katex/fonts'));
    expect(fonts).toContain('KaTeX_AMS-Regular.woff2');
    expect(fonts).toContain('KaTeX_Main-Regular.woff2');
    expect(fonts.every((name: string) => name.endsWith('.woff2'))).toBe(true);
  });

  test('every served animation page carries the content security policy', () => {
    content.build({ root, production: false });
    for (const name of ['anim-verifiee.html', 'anim-brouillon.html']) {
      const page = fs.readFileSync(path.join(root, 'public/content/animations', name), 'utf8');
      expect(page).toContain(`content="${content.CONTENT_SECURITY_POLICY}"`);
    }
    expect(content.CONTENT_SECURITY_POLICY).toContain("default-src 'none'");
  });

  test('content:new creates a draft with every header line', () => {
    const [file] = content.createItem('fiche', 'Équations du second degré', root);
    expect(file).toBe(path.join('content', 'fiches', 'equations-du-second-degre.md'));
    const parsed = content.parseFrontMatter(fs.readFileSync(path.join(root, file), 'utf8'));
    expect(Object.keys(parsed.data)).toEqual([
      'title',
      'chapter',
      'summary',
      'source',
      'licence',
      'author',
      'verified',
      'verified_by',
      'verified_at',
    ]);
    expect(parsed.data.verified).toBe(false);

    const files = content.createItem('animation', 'Le cercle', root);
    expect(files).toEqual([
      path.join('content', 'animations', 'le-cercle.html'),
      path.join('content', 'animations', 'le-cercle.meta.json'),
    ]);
    const meta = JSON.parse(fs.readFileSync(path.join(root, files[1]), 'utf8'));
    expect(meta).toMatchObject({ verified: false, aspect: '16:9', licence: 'own' });

    expect(() => content.createItem('fiche', 'Le cercle', root)).toThrow('déjà pris');
  });
});

describe('visibility in the app', () => {
  const items = [fiche(), draft(animation())];

  test('production shows verified items only', () => {
    expect(visibleItems(items, false).map((item) => item.slug)).toEqual(['module']);
  });

  test('development shows drafts too', () => {
    expect(visibleItems(items, true).map((item) => item.slug)).toEqual(['module', 'cercle']);
  });

  test('"verified" needs a name and a date', () => {
    expect(isVerified(fiche())).toBe(true);
    expect(isVerified(fiche({ verifiedBy: null }))).toBe(false);
    expect(isVerified(fiche({ verifiedAt: null }))).toBe(false);
  });
});
