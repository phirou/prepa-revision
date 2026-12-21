// From a draft to the app (scripts/content/workflow.js): content:import, content:verify,
// content:status. Everything runs in a temporary folder: the real _brouillons/ and content/
// are never read or written here.

// Node modules and the CommonJS content scripts (the project has no Node type definitions).
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const content = require('../scripts/content/lib');
const workflow = require('../scripts/content/workflow');
/* eslint-enable @typescript-eslint/no-require-imports */

type Problem = { level: 'error' | 'warning'; file: string; id?: string | null; message: string };
type Target = { kind: 'question' | 'fiche' | 'animation'; id: string; file: string };
type Moved = { kind: string; from: string; to: string[]; state?: string; count?: number };
type Report = {
  imported: Moved[];
  unchanged: Moved[];
  skipped: { from: string; reason: string }[];
  conflicts: { from: string; to: string; reason: string }[];
  errors: { from: string; message: string }[];
  reset: number;
};

const CHAPTER = 'mpsi.maths.series-numeriques';
const FICHE = 'content/fiches/mpsi-maths-series-numeriques.md';
const PAGE = 'content/animations/mpsi-maths-series-numeriques-riemann.html';
const META = 'content/animations/mpsi-maths-series-numeriques-riemann.meta.json';
const QUESTIONS = `content/questions/${CHAPTER}.json`;

const header = (verified: string) => `---
title: "Séries numériques"
chapter: "${CHAPTER}"
summary: "Nature d'une série."
source: "Notes de cours de Léo"
licence: "own"
author: "Léo"
${verified}
---

# Séries numériques

Le terme général tend vers $0$, mais cela ne suffit pas.
`;
// A chat that marks its own work as verified: the import must not believe it.
const FICHE_DRAFT = header('verified: true\nverified_by: "Claude"\nverified_at: "2026-01-01"');

const META_DRAFT = {
  title: 'Séries de Riemann',
  chapter: CHAPTER,
  summary: 'Faire varier α.',
  source: 'Faite avec Claude par Léo',
  licence: 'own',
  author: 'Léo',
  verified: false,
  aspect: '9:16',
};
const PAGE_DRAFT =
  '<!doctype html><html><head><title>Riemann</title></head><body><canvas></canvas><script>let t = 0;</script></body></html>';

const question = (n: number, more: object = {}) => ({
  id: `${CHAPTER}-q0${n}`,
  chapter: CHAPTER,
  type: 'qcm',
  enonce: `Question ${n} : que dire de $\\sum u_n$ ?`,
  choices: [
    { texte: 'On ne peut rien conclure', correct: true },
    { texte: 'Elle converge', correct: false, error_type: 'nécessaire pris pour suffisant' },
    { texte: 'Elle diverge', correct: false, error_type: 'condition inversée' },
    { texte: 'Elle oscille', correct: false, error_type: 'hors sujet' },
  ],
  explication: 'Contre-exemple : la série harmonique.',
  difficulte: 1,
  source: 'Notes de cours de Léo',
  licence: 'own',
  verified: false,
  ...more,
});

let root: string;
let drafts: string;

const at = (file: string) => path.join(root, file);
const read = (file: string): string => fs.readFileSync(at(file), 'utf8');
const readJson = (file: string) => JSON.parse(read(file));
const exists = (file: string): boolean => fs.existsSync(at(file));
function put(file: string, text: string | object) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
}
const draft = (file: string, text: string | object) => put(path.join(drafts, file), text);
const runImport = (): Report => workflow.importDrafts({ root, from: drafts });
const errorsOf = (): Problem[] =>
  content.check(root).problems.filter((problem: Problem) => problem.level === 'error');
/** Every file under a folder, with its content: to prove a folder was left alone. */
function snapshot(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) Object.assign(files, snapshot(full));
    else files[path.relative(drafts, full)] = fs.readFileSync(full, 'utf8');
  }
  return files;
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-'));
  drafts = path.join(root, 'depot');
  put(at('content/catalog.json'), fs.readFileSync('content/catalog.json', 'utf8'));
  // Sub-folders at any depth, and names with dots as the chats write them.
  draft('maths/mpsi.maths.series-numeriques.md', FICHE_DRAFT);
  draft('maths/CHECKLIST-mpsi.maths.series-numeriques.md', '# Check-list\n\n- [ ] relire q01\n');
  draft('maths/animations/mpsi.maths.series-numeriques-riemann.html', PAGE_DRAFT);
  draft('maths/animations/mpsi.maths.series-numeriques-riemann.meta.json', META_DRAFT);
  draft('maths/questions/mpsi.maths.series-numeriques.json', [
    question(1, { verified: true, verified_by: 'Claude', verified_at: '2026-01-01' }),
    question(2),
  ]);
  draft('mpsi.maths.series-numeriques.zip', 'PK');
});

afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('content:import', () => {
  test('copies fiches, animations and questions into content/, whatever the sub-folder', () => {
    const report = runImport();

    expect(report.errors).toEqual([]);
    expect(report.conflicts).toEqual([]);
    expect(report.imported.map((entry) => [entry.kind, entry.state, entry.to])).toEqual([
      ['animation', 'new', [PAGE, META]],
      ['fiche', 'new', [FICHE]],
      ['questions', 'new', [QUESTIONS]],
    ]);
    expect(report.imported[2].count).toBe(2);
    expect(read(PAGE)).toBe(PAGE_DRAFT);
    expect(read(FICHE)).toContain('Le terme général tend vers $0$');
    // What was imported passes content:check as it is.
    expect(errorsOf()).toEqual([]);
  });

  test('everything arrives as a draft, even what the draft calls verified', () => {
    const report = runImport();
    expect(report.reset).toBe(2); // the fiche and question 1

    expect(readJson(QUESTIONS).map((entry: { verified: boolean }) => entry.verified)).toEqual([
      false,
      false,
    ]);
    expect(readJson(QUESTIONS)[0]).not.toHaveProperty('verified_by');
    expect(readJson(META)).toMatchObject({ verified: false, verified_by: '', verified_at: '' });
    const fiche = content.parseFrontMatter(read(FICHE)).data;
    expect(fiche).toMatchObject({ verified: false, verified_by: '', verified_at: '' });

    const { items, questions } = content.check(root);
    expect([...items, ...questions].some((entry: { verified: boolean }) => entry.verified)).toBe(
      false,
    );
    expect(content.build({ root, production: true })).toMatchObject({ items: [], questions: [] });
  });

  test('says what it left aside: notes without a header, archives', () => {
    const { skipped } = runImport();
    expect(skipped.map((entry) => entry.from)).toEqual([
      'depot/maths/CHECKLIST-mpsi.maths.series-numeriques.md',
      'depot/mpsi.maths.series-numeriques.zip',
    ]);
    expect(skipped[0].reason).toContain('ce n’est pas une fiche');
    expect(skipped[1].reason).toContain('archive');
    expect(exists('content/fiches/checklist-mpsi-maths-series-numeriques.md')).toBe(false);
  });

  test('never writes in the drafts folder', () => {
    const before = snapshot(drafts);
    runImport();
    runImport();
    expect(snapshot(drafts)).toEqual(before);
  });

  test('a second import with nothing new changes nothing', () => {
    runImport();
    const report = runImport();
    expect(report.imported).toEqual([]);
    expect(report.unchanged).toHaveLength(3);
  });

  test('a draft that changed replaces the draft in content/', () => {
    runImport();
    draft('maths/questions/mpsi.maths.series-numeriques.json', [
      question(1),
      question(2),
      question(3),
    ]);
    const report = runImport();
    expect(report.imported.map((entry) => [entry.kind, entry.state, entry.count])).toEqual([
      ['questions', 'updated', 3],
    ]);
    expect(readJson(QUESTIONS)).toHaveLength(3);
  });

  test('never overwrites a file that has something verified: it is a conflict', async () => {
    runImport();
    await workflow.verify({ root, target: `${CHAPTER}-q01` });
    await workflow.verify({ root, target: 'mpsi-maths-series-numeriques' });
    await workflow.verify({ root, target: 'mpsi-maths-series-numeriques-riemann' });
    const verified = {
      [QUESTIONS]: read(QUESTIONS),
      [FICHE]: read(FICHE),
      [META]: read(META),
      [PAGE]: read(PAGE),
    };

    // The chats send new versions of everything.
    draft(
      'maths/mpsi.maths.series-numeriques.md',
      FICHE_DRAFT.replace('ne suffit pas', 'NE SUFFIT PAS'),
    );
    draft(
      'maths/animations/mpsi.maths.series-numeriques-riemann.html',
      PAGE_DRAFT.replace('t = 0', 't = 1'),
    );
    draft('maths/questions/mpsi.maths.series-numeriques.json', [
      question(1, { enonce: 'Autre énoncé' }),
      question(2),
      question(3),
    ]);
    const report = runImport();

    expect(report.imported).toEqual([]);
    expect(report.conflicts.map((entry) => entry.to)).toEqual([PAGE, FICHE, QUESTIONS]);
    for (const [file, text] of Object.entries(verified)) expect(read(file)).toBe(text);

    const questions = report.conflicts[2];
    expect(questions.from).toBe('depot/maths/questions/mpsi.maths.series-numeriques.json');
    expect(questions.reason).toContain('1 question vérifiée');
    // The new question is named, so it can be added by hand.
    expect(questions.reason).toContain(`${CHAPTER}-q03`);
  });

  test('a file it cannot read is an error, and nothing of it is copied', () => {
    draft('casse.json', '[ { "id": "x", ]');
    draft('pas-une-liste.json', { titre: 'rien' });
    draft('orpheline.html', PAGE_DRAFT);
    draft('sans-page.meta.json', META_DRAFT);
    draft('en-tete-casse.md', '---\ntitle: "pas fermé\n---\n\nTexte\n');

    const { errors } = runImport();
    const messages = Object.fromEntries(errors.map((entry) => [entry.from, entry.message]));
    expect(messages['depot/casse.json']).toContain('JSON invalide');
    expect(messages['depot/pas-une-liste.json']).toContain('ce n’est pas une liste de questions');
    expect(messages['depot/orpheline.html']).toContain('il manque orpheline.meta.json');
    expect(messages['depot/sans-page.meta.json']).toContain('il manque sans-page.html');
    expect(messages['depot/en-tete-casse.md']).toContain('ligne 2 de l’en-tête');
    expect(errors).toHaveLength(5);

    expect(fs.readdirSync(at('content/questions'))).toEqual([`${CHAPTER}.json`]);
    expect(fs.readdirSync(at('content/fiches'))).toEqual(['mpsi-maths-series-numeriques.md']);
    expect(fs.readdirSync(at('content/animations'))).toHaveLength(2);
  });

  test('two drafts for the same place: the second is an error', () => {
    draft('copie/mpsi.maths.series-numeriques.json', [question(4)]);
    const { errors, imported } = runImport();
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('va au même endroit');
    expect(imported.filter((entry) => entry.kind === 'questions')).toHaveLength(1);
  });

  test('a wrong chapter id is copied as it is: content:check asks "did you mean", nothing is guessed', () => {
    const wrong = 'mp.maths.series-numeriques';
    draft('maths/questions/mpsi.maths.series-numeriques.json', [
      { ...question(1), chapter: wrong },
      { ...question(2), chapter: wrong },
    ]);
    runImport();

    expect(exists(`content/questions/${wrong}.json`)).toBe(true);
    expect(exists(QUESTIONS)).toBe(false);
    const errors = errorsOf();
    expect(errors).toHaveLength(2);
    expect(errors[0].file).toBe(`content/questions/${wrong}.json`);
    expect(errors[0].message).toContain(`Tu voulais dire « ${CHAPTER} » ?`);
  });

  test('no drafts folder: says so', () => {
    expect(() => workflow.importDrafts({ root, from: path.join(root, 'nulle-part') })).toThrow(
      'n’existe pas',
    );
  });
});

describe('content:verify', () => {
  const NOW = new Date(2026, 11, 21, 0, 30); // 21 December 2026, 00:30, local time

  beforeEach(() => {
    runImport();
  });

  test('the date is the local day', () => {
    expect(workflow.localDate(NOW)).toBe('2026-12-21');
    expect(workflow.localDate(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });

  test('a single question: signed "Léo" by default, dated today, the others untouched', async () => {
    const result = await workflow.verify({ root, target: `${CHAPTER}-q02`, now: NOW });

    expect(result.done.map((entry: Target) => [entry.kind, entry.id, entry.file])).toEqual([
      ['question', `${CHAPTER}-q02`, QUESTIONS],
    ]);
    const [first, second] = readJson(QUESTIONS);
    expect(second).toMatchObject({ verified: true, verified_by: 'Léo', verified_at: '2026-12-21' });
    expect(first).toMatchObject({ verified: false });
    expect(first).not.toHaveProperty('verified_by');
    expect(errorsOf()).toEqual([]);
    // Production now serves that question, and only that one.
    const built = content.build({ root, production: true });
    expect(built.questions.map((entry: { id: string }) => entry.id)).toEqual([`${CHAPTER}-q02`]);
  });

  test('--by signs with another name', async () => {
    await workflow.verify({ root, target: `${CHAPTER}-q01`, by: 'Camille', now: NOW });
    expect(readJson(QUESTIONS)[0]).toMatchObject({ verified: true, verified_by: 'Camille' });
    await expect(workflow.verify({ root, target: `${CHAPTER}-q02`, by: ' ' })).rejects.toThrow(
      'Il manque le prénom',
    );
  });

  test('a single fiche: only the three header lines change', async () => {
    const before = read(FICHE);
    await workflow.verify({ root, target: 'mpsi-maths-series-numeriques', now: NOW });

    const after = read(FICHE);
    expect(content.parseFrontMatter(after).data).toMatchObject({
      verified: true,
      verified_by: 'Léo',
      verified_at: '2026-12-21',
    });
    const changed = after.split('\n').filter((line, index) => line !== before.split('\n')[index]);
    expect(changed).toEqual(['verified: true', 'verified_by: "Léo"', 'verified_at: 2026-12-21']);
    expect(errorsOf()).toEqual([]);
  });

  test('a single animation: its .meta.json is signed, its page is not touched', async () => {
    await workflow.verify({ root, target: 'mpsi-maths-series-numeriques-riemann', now: NOW });
    expect(readJson(META)).toMatchObject({
      verified: true,
      verified_by: 'Léo',
      verified_at: '2026-12-21',
      aspect: '9:16',
    });
    expect(read(PAGE)).toBe(PAGE_DRAFT);
  });

  test('verifying twice keeps the first signature', async () => {
    await workflow.verify({ root, target: `${CHAPTER}-q01`, now: NOW });
    const again = await workflow.verify({
      root,
      target: `${CHAPTER}-q01`,
      by: 'Camille',
      now: new Date(2027, 0, 1),
    });
    expect(again.done).toEqual([]);
    expect(again.already).toHaveLength(1);
    expect(readJson(QUESTIONS)[0]).toMatchObject({ verified_by: 'Léo', verified_at: '2026-12-21' });
  });

  test('an unknown name is an error, with the closest names; nothing is guessed', async () => {
    const before = read(QUESTIONS);
    await expect(workflow.verify({ root, target: `${CHAPTER}-q99` })).rejects.toThrow(
      'Rien ne s’appelle',
    );
    // The file name with dots, as in _brouillons/: the slug is suggested, not applied.
    await expect(
      workflow.verify({ root, target: 'mpsi.maths.series-numeriques-riemann' }),
    ).rejects.toThrow('Tu voulais dire « mpsi-maths-series-numeriques-riemann » (animation) ?');
    await expect(workflow.verify({ root, target: CHAPTER })).rejects.toThrow(
      `est un chapitre. Pour tout vérifier d’un coup : npm run content:verify -- --chapter ${CHAPTER}`,
    );
    await expect(workflow.verify({ root })).rejects.toThrow('Dis quoi vérifier');
    expect(read(QUESTIONS)).toBe(before);
    expect(readJson(META).verified).toBe(false);
  });

  test('what does not pass content:check cannot be verified', async () => {
    const broken = readJson(QUESTIONS);
    broken[0].choices[1].correct = true; // two right answers
    put(at(QUESTIONS), JSON.stringify(broken, null, 2));
    const before = read(QUESTIONS);

    await expect(workflow.verify({ root, target: `${CHAPTER}-q01` })).rejects.toThrow(
      'il en faut exactement une',
    );
    expect(read(QUESTIONS)).toBe(before);

    // A fiche with no summary yet: a draft is fine, a verified item is not.
    put(at(FICHE), read(FICHE).replace(/^summary: .*$/m, 'summary: ""'));
    await expect(workflow.verify({ root, target: 'mpsi-maths-series-numeriques' })).rejects.toThrow(
      'le résumé (« summary ») est vide',
    );
    expect(content.parseFrontMatter(read(FICHE)).data.verified).toBe(false);
  });

  describe('--chapter', () => {
    test('lists what it will mark and asks first: "no" changes nothing', async () => {
      const before = { [QUESTIONS]: read(QUESTIONS), [FICHE]: read(FICHE), [META]: read(META) };
      const confirm = jest.fn(async () => false);

      const result = await workflow.verify({ root, chapter: CHAPTER, confirm, now: NOW });

      expect(confirm).toHaveBeenCalledTimes(1);
      const asked = (
        confirm.mock.calls[0] as unknown as [{ chapter: string; targets: Target[] }]
      )[0];
      expect(asked.chapter).toBe(CHAPTER);
      expect(asked.targets.map((entry) => `${entry.kind} ${entry.id}`).sort()).toEqual([
        'animation mpsi-maths-series-numeriques-riemann',
        'fiche mpsi-maths-series-numeriques',
        `question ${CHAPTER}-q01`,
        `question ${CHAPTER}-q02`,
      ]);
      expect(result).toMatchObject({ cancelled: true, done: [] });
      for (const [file, text] of Object.entries(before)) expect(read(file)).toBe(text);
    });

    test('with no one to answer, nothing is verified', async () => {
      const result = await workflow.verify({ root, chapter: CHAPTER, now: NOW });
      expect(result).toMatchObject({ cancelled: true, done: [] });
      expect(readJson(QUESTIONS).every((entry: { verified: boolean }) => !entry.verified)).toBe(
        true,
      );
    });

    test('only "y" (or yes, o, oui) is a yes', () => {
      for (const answer of ['y', 'Y', ' yes ', 'o', 'Oui'])
        expect(workflow.isYes(answer)).toBe(true);
      for (const answer of ['', 'n', 'N', 'non', 'no', 'yy', 'ok']) {
        expect(workflow.isYes(answer)).toBe(false);
      }
    });

    test('"yes" marks the whole chapter', async () => {
      const result = await workflow.verify({
        root,
        chapter: CHAPTER,
        confirm: async () => true,
        now: NOW,
      });

      expect(result.done).toHaveLength(4);
      const signed = { verified: true, verified_by: 'Léo', verified_at: '2026-12-21' };
      for (const entry of readJson(QUESTIONS)) expect(entry).toMatchObject(signed);
      expect(readJson(META)).toMatchObject(signed);
      expect(content.parseFrontMatter(read(FICHE)).data).toMatchObject(signed);
      expect(errorsOf()).toEqual([]);

      // Nothing left: the question is not even asked.
      const confirm = jest.fn(async () => true);
      const again = await workflow.verify({ root, chapter: CHAPTER, confirm, now: NOW });
      expect(confirm).not.toHaveBeenCalled();
      expect(again.done).toEqual([]);
      expect(again.already).toHaveLength(4);
    });

    test('what has an error is left out, and said', async () => {
      const broken = readJson(QUESTIONS);
      broken[1].difficulte = 9;
      put(at(QUESTIONS), JSON.stringify(broken, null, 2));

      const confirm = jest.fn(async () => true);
      const result = await workflow.verify({ root, chapter: CHAPTER, confirm, now: NOW });

      expect(result.done.map((entry: Target) => entry.id)).not.toContain(`${CHAPTER}-q02`);
      expect(result.leftOut.map((entry: Target) => entry.id)).toEqual([`${CHAPTER}-q02`]);
      expect(result.leftOut[0].reasons[0]).toContain('« difficulte » doit être un entier');
      expect(readJson(QUESTIONS)[1].verified).toBe(false);
    });

    test('an unknown chapter gets a "did you mean"', async () => {
      await expect(
        workflow.verify({ root, chapter: 'mp.maths.series-numeriques', confirm: async () => true }),
      ).rejects.toThrow(`Tu voulais dire « ${CHAPTER} » ?`);
    });
  });
});

describe('content:status', () => {
  test('counts verified and drafts per matière and chapter', async () => {
    runImport();
    await workflow.verify({ root, target: `${CHAPTER}-q01` });
    await workflow.verify({ root, target: 'mpsi-maths-series-numeriques' });

    const { matieres, errors } = workflow.status(root);
    expect(errors).toBe(0);
    expect(matieres.map((matiere: { label: string }) => matiere.label)).toEqual([
      'Maths',
      'Physique',
      'SI',
      'Anglais',
    ]);
    const [maths, physique] = matieres;
    expect(maths.chapters).toEqual([
      {
        id: CHAPTER,
        title: 'Séries numériques',
        fiches: { verified: 1, draft: 0 },
        animations: { verified: 0, draft: 1 },
        questions: { verified: 1, draft: 1 },
      },
    ]);
    expect(maths.totals.questions).toEqual({ verified: 1, draft: 1 });
    expect(maths.empty).toBe(28);
    expect(physique).toMatchObject({ chapters: [], empty: 25 });
  });
});

describe('animations: what the closed frame forbids', () => {
  test('nothing to say about a plain page', () => {
    expect(content.sandboxIssues(PAGE_DRAFT)).toEqual([]);
    expect(content.sandboxIssues('<script>const confirmed = showAlert(x);</script>')).toEqual([]);
  });

  test.each([
    ['<script>localStorage.setItem("a", 1)</script>', 'localStorage'],
    ['<script>document.cookie = "a=1"</script>', 'document.cookie'],
    ['<script>if (x) alert("gagné")</script>', 'alert / confirm / prompt'],
    ['<form action="/envoi"><input></form>', 'un formulaire <form>'],
    ['<script>window.open("https://example.org")</script>', 'window.open'],
    ['<a href="#" target="_blank">lien</a>', 'target="_blank"'],
    ['<script>top.location = "/"</script>', 'top.location'],
  ])('%s is reported', (html, issue) => {
    const issues: string[] = content.sandboxIssues(html);
    expect(issues.some((entry) => entry.includes(issue))).toBe(true);
  });

  test('content:check warns about it, with the file', () => {
    runWith('<script>localStorage.clear()</script>');
    const warnings = content
      .check(root)
      .problems.filter((problem: Problem) => problem.level === 'warning');
    expect(warnings).toHaveLength(1);
    expect(warnings[0].file).toBe(PAGE);
    expect(warnings[0].message).toContain('l’animation utilise localStorage');
  });

  function runWith(script: string) {
    draft(
      'maths/animations/mpsi.maths.series-numeriques-riemann.html',
      PAGE_DRAFT.replace('<script>let t = 0;</script>', script),
    );
    runImport();
  }
});
