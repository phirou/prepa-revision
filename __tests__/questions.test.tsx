// Questions as content: content/questions/<chapter-id>.json, checked and pre-rendered by
// scripts/content/lib.js, served by src/lib/bank.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeScreen from '../app/(tabs)/index';
import SessionScreen from '../app/session';
import { ScheduledSession } from '../src/components/ScheduledSession';
import { buildBank, isVerifiedQuestion, questionBank, servedQuestions } from '../src/lib/bank';
import { allChapters } from '../src/lib/catalog';
import { chapterMastery } from '../src/lib/progress';
import { getReviews, recordReview, resetReviewStore, REVIEWS_KEY } from '../src/lib/reviewStore';
import { buildSession, countDue, type ReviewStates } from '../src/lib/scheduler';
import { contentQuestion, draftQuestion, setQuestions } from '../testUtils/libraryFixture';

// Node modules and the CommonJS content script (the project has no Node type definitions).
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const content = require('../scripts/content/lib');
/* eslint-enable @typescript-eslint/no-require-imports */

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  SafeAreaView: jest.requireActual('react-native').View,
}));

type Problem = { level: 'error' | 'warning'; file: string; id?: string | null; message: string };

const CHAPTER = 'mpsi.maths.series-numeriques';
const CATALOG = [CHAPTER, 'mpsi.maths.derivation', 'mp.maths.reduction'];
const FILE = `content/questions/${CHAPTER}.json`;

const QCM = {
  id: `${CHAPTER}-q01`,
  chapter: CHAPTER,
  type: 'qcm',
  enonce: 'On sait que $u_n \\to 0$. Que dire de $\\sum u_n$ ?',
  choices: [
    { texte: 'On ne peut rien conclure', correct: true },
    { texte: 'Elle converge', correct: false, error_type: 'confond nécessaire et suffisant' },
    { texte: 'Elle diverge', correct: false, error_type: 'inverse la condition' },
    { texte: 'Elle converge si $u_n \\ge 0$', correct: false, error_type: 'signe constant' },
  ],
  explication: 'Contre-exemple : $u_n = \\frac{1}{n}$.',
  difficulte: 1,
  source: 'Notes de cours de Léo',
  licence: 'own',
  verified: false,
};

const COURS = {
  id: `${CHAPTER}-q02`,
  chapter: CHAPTER,
  type: 'cours',
  enonce: 'Énoncer le critère de Riemann.',
  reponse: '$\\sum \\frac{1}{n^\\alpha}$ converge si et seulement si $\\alpha > 1$.',
  explication: 'Par comparaison série-intégrale.',
  difficulte: 2,
  source: 'Notes de cours de Léo',
  licence: 'own',
  verified: true,
  verified_by: 'Léo',
  verified_at: '2026-12-20',
};

function entry(data: unknown, file = FILE, parseError: string | null = null) {
  return {
    kind: 'questions',
    file,
    name: path.basename(file, '.json'),
    data,
    parseError,
  };
}

function check(...questions: object[]) {
  return content.validate([entry(questions)], CATALOG) as {
    problems: Problem[];
    questions: Record<string, unknown>[];
  };
}

function errorsOf(...questions: object[]): string[] {
  return check(...questions)
    .problems.filter((problem) => problem.level === 'error')
    .map((problem) => problem.message);
}

beforeEach(async () => {
  mockPush.mockClear();
  setQuestions();
  resetReviewStore();
  await AsyncStorage.clear();
});

describe('content:check on questions', () => {
  test('accepts a QCM and a question de cours, in the shape the app uses', () => {
    const { problems, questions } = check(QCM, COURS);
    expect(problems).toEqual([]);
    expect(questions).toHaveLength(2);

    expect(questions[0]).toMatchObject({
      id: QCM.id,
      chapter_id: CHAPTER,
      type: 'qcm',
      statut: 'a_valider',
      verified: false,
      verifiedBy: null,
      verifiedAt: null,
    });
    // A question de cours: its answer is the single, correct, choice.
    expect(questions[1]).toMatchObject({
      type: 'cours',
      statut: 'valide',
      verified: true,
      verifiedBy: 'Léo',
      verifiedAt: '2026-12-20',
    });
    const answers = questions[1].choices as { texte: string; correct: boolean; html: string }[];
    expect(answers).toHaveLength(1);
    expect(answers[0]).toMatchObject({ texte: COURS.reponse, correct: true });
    expect(answers[0].html).toContain('class="katex"');
  });

  test('LaTeX is rendered at build time; plain text is left as text', () => {
    const [question] = check(QCM).questions as {
      enonceHtml?: string;
      explicationHtml?: string;
      choices: { texte: string; html?: string; error_type?: string }[];
    }[];
    expect(question.enonceHtml).toContain('class="katex"');
    expect(question.enonceHtml).toContain('<math');
    expect(question.enonceHtml).not.toContain('$');
    expect(question.explicationHtml).toContain('class="katex"');
    expect(question.choices[0].html).toBeUndefined(); // "On ne peut rien conclure"
    expect(question.choices[3].html).toContain('class="katex"');
    expect(question.choices[1].error_type).toBe('confond nécessaire et suffisant');
  });

  test('Markdown emphasis works, raw HTML is shown as text', () => {
    expect(content.renderText('Une série **absolument** convergente')).toBe(
      'Une série <strong>absolument</strong> convergente',
    );
    expect(content.renderText('<img src=x onerror=alert(1)>')).not.toContain('<img');
    expect(content.renderText('$$x^2$$')).toContain('katex-display');
  });

  test('a KaTeX error is reported with the file and the question id', () => {
    const { problems, questions } = check({ ...QCM, explication: 'Car $\\frac{1}{$.' });
    expect(questions).toEqual([]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ level: 'error', file: FILE, id: QCM.id });
    expect(problems[0].message).toContain(`question « ${QCM.id} »`);
    expect(problems[0].message).toContain('formule LaTeX invalide dans « explication »');

    const inChoice = errorsOf({
      ...QCM,
      choices: [
        QCM.choices[0],
        { texte: '$\\badcommand$', correct: false },
        ...QCM.choices.slice(2),
      ],
    });
    expect(inChoice[0]).toContain('formule LaTeX invalide dans « choices[1] »');
  });

  test('broken JSON, or a file that is not a list, is an error on the file', () => {
    const broken = content.validate(
      [entry(null, FILE, 'JSON invalide (Unexpected token } in JSON at position 12)')],
      CATALOG,
    );
    expect(broken.problems).toEqual([
      {
        level: 'error',
        file: FILE,
        message: 'JSON invalide (Unexpected token } in JSON at position 12)',
      },
    ]);
    const notAList = content.validate([entry({ questions: [QCM] })], CATALOG);
    expect(notAList.problems[0].message).toContain('une liste de questions');
  });

  test('ids are unique, across files too', () => {
    const { problems } = content.validate(
      [entry([QCM]), entry([{ ...QCM }], 'content/questions/mpsi.maths.derivation.json')],
      CATALOG,
    ) as { problems: Problem[] };
    const errors = problems.filter((problem) => problem.level === 'error');
    expect(errors).toHaveLength(1);
    expect(errors[0].file).toBe('content/questions/mpsi.maths.derivation.json');
    expect(errors[0].message).toContain(`l’id est déjà pris par une question de ${FILE}`);
  });

  test('the chapter must exist; the wrong filière gets a "did you mean"', () => {
    expect(errorsOf({ ...QCM, chapter: 'mp.maths.series-numeriques' })[0]).toContain(
      'Tu voulais dire « mpsi.maths.series-numeriques » ?',
    );
    expect(errorsOf({ ...QCM, chapter: 'mpsi.maths.reduction' })[0]).toContain(
      'Tu voulais dire « mp.maths.reduction » ?',
    );
    expect(errorsOf({ ...QCM, chapter: 'mpsi.maths.nulle-part' })[0]).toContain(
      'chapitre « mpsi.maths.nulle-part » inconnu',
    );
    expect(errorsOf({ ...QCM, chapter: '' })[0]).toContain('champ « chapter » manquant');
  });

  test('a QCM has exactly one correct choice; not 4 choices is only a warning', () => {
    const allWrong = QCM.choices.map((choice) => ({ ...choice, correct: false }));
    expect(errorsOf({ ...QCM, choices: allWrong })[0]).toContain(
      '0 réponse marquée "correct": true : il en faut exactement une',
    );
    const twoRight = QCM.choices.map((choice, index) => ({ ...choice, correct: index < 2 }));
    expect(errorsOf({ ...QCM, choices: twoRight })[0]).toContain(
      '2 réponses marquées "correct": true : il en faut exactement une',
    );
    expect(errorsOf({ ...QCM, choices: undefined })[0]).toContain('un QCM a besoin de « choices »');

    const three = check({ ...QCM, choices: QCM.choices.slice(0, 3) });
    expect(three.questions).toHaveLength(1);
    expect(three.problems).toHaveLength(1);
    expect(three.problems[0]).toMatchObject({ level: 'warning', id: QCM.id });
    expect(three.problems[0].message).toContain('3 réponses au lieu de 4');
  });

  test('an answer that points at another one by its place: a warning, the app shuffles them', () => {
    const choices = [
      ...QCM.choices.slice(0, 3),
      { texte: 'Les deux réponses précédentes', correct: false },
    ];
    const pointing = check({ ...QCM, choices });
    expect(pointing.questions).toHaveLength(1);
    expect(pointing.problems).toHaveLength(1);
    expect(pointing.problems[0]).toMatchObject({ level: 'warning', id: QCM.id });
    expect(pointing.problems[0].message).toContain('« réponses précédentes »');
    expect(pointing.problems[0].message).toContain('les réponses sont mélangées');

    const above = [
      ...QCM.choices.slice(0, 3),
      { texte: 'Aucune des réponses ci-dessus', correct: false },
    ];
    expect(check({ ...QCM, choices: above }).problems[0].message).toContain('« ci-dessus »');
    // "None of the three" means the same wherever it lands.
    const none = [...QCM.choices.slice(0, 3), { texte: 'Aucune des trois', correct: false }];
    expect(check({ ...QCM, choices: none }).problems).toHaveLength(0);
    expect(check(QCM).problems).toHaveLength(0);
  });

  test.each([
    [{ difficulte: 0 }, '« difficulte » doit être un entier de 1 (facile) à 5 (difficile)'],
    [{ difficulte: 6 }, '« difficulte » doit être un entier'],
    [{ difficulte: '2' }, '« difficulte » doit être un entier'],
    [{ explication: '' }, 'champ « explication » manquant ou vide'],
    [{ enonce: ' ' }, 'champ « enonce » manquant ou vide'],
    [{ type: 'vrai-faux' }, '« type » doit valoir "qcm" ou "cours"'],
    [{ licence: 'CC-BY-NC' }, 'la clause NC'],
    [{ licence: undefined }, 'licence manquante'],
    [{ source: 'Annales CCINP 2023' }, 'les sujets de concours (annales)'],
    [{ verified: 'oui' }, 'champ « verified » manquant'],
    [{ verified: true }, 'verified: true sans « verified_by »'],
    [{ id: 'Question 1' }, '« id » invalide'],
    [{ id: undefined }, 'champ « id » manquant ou vide'],
  ])('rejects %j', (change, message) => {
    const errors = errorsOf({ ...QCM, ...change });
    expect(errors.some((error) => error.includes(message))).toBe(true);
  });

  test('a question de cours needs its answer', () => {
    expect(errorsOf({ ...COURS, reponse: undefined })[0]).toContain(
      'une question de cours a besoin de « reponse »',
    );
  });

  test('one bad question does not take the others of the file with it', () => {
    const { questions } = check(QCM, { ...COURS, difficulte: 9 });
    expect(questions.map((question) => question.id)).toEqual([QCM.id]);
  });
});

describe('content:build with questions', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'questions-'));
    fs.mkdirSync(path.join(root, 'content/questions'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'content/catalog.json'),
      fs.readFileSync('content/catalog.json', 'utf8'),
    );
    fs.writeFileSync(
      path.join(root, 'content/questions', `${CHAPTER}.json`),
      JSON.stringify([QCM, COURS]),
    );
    const complexes = 'mpsi.maths.nombres-complexes';
    fs.writeFileSync(
      path.join(root, 'content/questions', `${complexes}.json`),
      JSON.stringify([{ ...COURS, id: `${complexes}-q01`, chapter: complexes }]),
    );
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  function idsInIndex(): string[] {
    const index = fs.readFileSync(path.join(root, 'src/data/library.generated.ts'), 'utf8');
    expect(index).toContain('export const QUESTIONS: Question[]');
    return [...index.matchAll(/"id": "([^"]+)"/g)].map((match) => match[1]);
  }

  test('production: 0 draft served, verified questions only, in programme order', () => {
    const { questions } = content.build({ root, production: true });
    // "Nombres complexes" comes before "Séries numériques" in the programme.
    expect(idsInIndex()).toEqual(['mpsi.maths.nombres-complexes-q01', COURS.id]);
    expect(questions.every((question: { verified: boolean }) => question.verified)).toBe(true);
  });

  test('development: drafts are in, to be checked in the app', () => {
    content.build({ root, production: false });
    expect(idsInIndex()).toEqual(['mpsi.maths.nombres-complexes-q01', QCM.id, COURS.id]);
  });

  test('production with nothing verified: an empty, valid index', () => {
    fs.rmSync(path.join(root, 'content/questions/mpsi.maths.nombres-complexes.json'));
    fs.writeFileSync(
      path.join(root, 'content/questions', `${CHAPTER}.json`),
      JSON.stringify([QCM]),
    );
    content.build({ root, production: true });
    expect(idsInIndex()).toEqual([]);
  });
});

describe('the bank the app serves', () => {
  const verified = contentQuestion();
  const draft = draftQuestion(contentQuestion({ id: 'mpsi.maths.nombres-complexes-q02' }));

  test('production serves verified questions only', () => {
    expect(servedQuestions([verified, draft], false)).toEqual([verified]);
    expect(servedQuestions([draft], false)).toEqual([]);
    expect(servedQuestions([verified, draft], true)).toEqual([verified, draft]);
  });

  test('"verified" needs a name and a date', () => {
    expect(isVerifiedQuestion(verified)).toBe(true);
    expect(isVerifiedQuestion({ ...verified, verifiedBy: null })).toBe(false);
    expect(isVerifiedQuestion({ ...verified, verifiedAt: null })).toBe(false);
    expect(isVerifiedQuestion(draft)).toBe(false);
  });

  test('production never falls back on the dev sample: no question means none', () => {
    setQuestions([draft]);
    expect(questionBank(false)).toEqual([]);
    setQuestions();
    expect(questionBank(false)).toEqual([]);
    expect(buildBank(questionBank(false), allChapters(false))).toEqual({
      questions: [],
      chapters: [],
    });
  });

  test('development: the content questions, or the dev sample while there are none', () => {
    expect(questionBank(true).every((question) => question.id.startsWith('dev-'))).toBe(true);
    setQuestions([verified, draft]);
    expect(questionBank(true)).toEqual([verified, draft]);
  });

  test('the bank lists the chapters it covers', () => {
    const bank = buildBank([verified, draft], allChapters(false));
    expect(bank.chapters.map((chapter) => chapter.id)).toEqual(['mpsi.maths.nombres-complexes']);
    // A question of a chapter the catalogue does not know is left out.
    expect(
      buildBank([{ ...verified, chapter_id: 'ailleurs' }], allChapters(false)).questions,
    ).toEqual([]);
  });
});

describe('reviews of questions that no longer exist', () => {
  const kept = contentQuestion();
  const due = { box: 1, dueAt: '2000-01-01T00:00:00.000Z', lastResult: 'a_revoir', seenCount: 1 };
  const mastered = { box: 5, dueAt: '2999-01-01T00:00:00.000Z', lastResult: 'juste', seenCount: 5 };
  const states = { 'dev-q1': due, 'removed-q7': mastered, [kept.id]: mastered } as ReviewStates;

  test('are ignored: not due, not in a session, not counted in mastery', () => {
    const bank = buildBank([kept], allChapters(false));
    const now = new Date();
    expect(countDue(bank.questions, states, now)).toBe(0);
    expect(buildSession(bank.questions, states, now)).toEqual([]);
    expect(chapterMastery(bank.chapters, bank.questions, states)).toEqual([
      { chapter: bank.chapters[0], total: 1, mastered: 1, percent: 100 },
    ]);
  });

  test('are not deleted from the device', async () => {
    await AsyncStorage.setItem(REVIEWS_KEY, JSON.stringify(states));
    await recordReview(kept.id, 'a_revoir', new Date());

    const saved = JSON.parse((await AsyncStorage.getItem(REVIEWS_KEY)) ?? '{}');
    expect(Object.keys(saved).sort()).toEqual(['dev-q1', kept.id, 'removed-q7'].sort());
    expect(saved['removed-q7']).toMatchObject(mastered);
    expect(getReviews().states[kept.id].box).toBe(1);
  });
});

describe('a session on content questions', () => {
  test('in development a draft question carries a "Brouillon" badge; a verified one does not', async () => {
    const draft = draftQuestion(contentQuestion());
    const view = await render(<ScheduledSession bank={[draft]} onExit={jest.fn()} />);
    expect(await screen.findByText('Quel est le module de 1 + i ?')).toBeOnTheScreen();
    expect(screen.getByText('Brouillon')).toBeOnTheScreen();
    await view.unmount();

    resetReviewStore();
    await render(<ScheduledSession bank={[contentQuestion()]} onExit={jest.fn()} />);
    expect(await screen.findByText('Quel est le module de 1 + i ?')).toBeOnTheScreen();
    expect(screen.queryByText('Brouillon')).not.toBeOnTheScreen();
  });

  test('the home and the session use the content questions once there are some', async () => {
    setQuestions([contentQuestion(), contentQuestion({ id: 'mpsi.maths.nombres-complexes-q02' })]);
    await AsyncStorage.setItem(
      REVIEWS_KEY,
      JSON.stringify({
        'mpsi.maths.nombres-complexes-q02': {
          box: 1,
          dueAt: '2000-01-01T00:00:00.000Z',
          lastResult: 'a_revoir',
          seenCount: 1,
        },
        // A review of the old dev sample: kept, but it no longer counts.
        'dev-q1': {
          box: 1,
          dueAt: '2000-01-01T00:00:00.000Z',
          lastResult: 'a_revoir',
          seenCount: 1,
        },
      }),
    );
    const home = await render(<HomeScreen />);
    expect(await screen.findByText("1 question à revoir aujourd'hui")).toBeOnTheScreen();
    await home.unmount();

    await render(<SessionScreen />);
    expect(await screen.findByText('Question 1 / 2')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '√2' }));
    expect(screen.getByText('Juste !')).toBeOnTheScreen();
  });
});
