// The review screen (app/relecture.tsx): every draft of a chapter with its answers, for the
// person who verifies. Development only.
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import RelectureScreen from '../app/relecture';
import {
  reviewChapters,
  reviewLabel,
  verifyChapterCommand,
  verifyCommand,
} from '../src/lib/review';
import {
  animation,
  contentQuestion,
  draft,
  draftQuestion,
  fiche,
  setLibrary,
  setQuestions,
} from '../testUtils/libraryFixture';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  },
  Redirect: ({ href }: { href: string }) =>
    jest
      .requireActual('react')
      .createElement(jest.requireActual('react-native').Text, null, `redirect:${href}`),
}));

const COMPLEXES = 'mpsi.maths.nombres-complexes';
const FILTRAGE = 'mpsi.physique.filtrage-lineaire';

const qcm = draftQuestion(
  contentQuestion({
    id: `${COMPLEXES}-q01`,
    choices: [
      { texte: '√2', correct: true },
      { texte: '2', correct: false, error_type: 'oublie la racine' },
      { texte: '1', correct: false },
    ],
    difficulte: 3,
    source: 'Notes de cours de Léo',
  }),
);
const cours = draftQuestion(
  contentQuestion({
    id: `${COMPLEXES}-q02`,
    type: 'cours',
    enonce: 'Donner la forme exponentielle.',
    choices: [{ texte: 'z = r e^{iθ}', correct: true }],
    explication: 'Avec r le module et θ un argument.',
  }),
);
const verified = contentQuestion({ id: `${COMPLEXES}-q03` });
const physique = draftQuestion(
  contentQuestion({ id: `${FILTRAGE}-q01`, chapter_id: FILTRAGE, enonce: 'Un passe-bas ?' }),
);
const draftFiche = draft(fiche({ slug: 'mpsi-maths-nombres-complexes', chapter: COMPLEXES }));
const draftAnimation = draft(
  animation({ slug: 'mpsi-maths-nombres-complexes-cercle', chapter: COMPLEXES }),
);
const verifiedFiche = fiche({ slug: 'deja-relue', title: 'Déjà relue', chapter: COMPLEXES });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  mockPush.mockClear();
  setQuestions([qcm, cours, verified, physique]);
  setLibrary([draftFiche, draftAnimation, verifiedFiche]);
});

afterEach(() => {
  setQuestions();
  setLibrary();
});

describe('what is left to review', () => {
  test('only chapters with drafts, in programme order, with their drafts only', () => {
    const chapters = reviewChapters();
    expect(chapters.map((entry) => entry.chapter.id)).toEqual([COMPLEXES, FILTRAGE]);

    const [complexes] = chapters;
    expect(complexes.questions.map((question) => question.id)).toEqual([qcm.id, cours.id]);
    expect(complexes.verifiedQuestions).toBe(1);
    expect(complexes.items.map((item) => item.slug).sort()).toEqual([
      draftFiche.slug,
      draftAnimation.slug,
    ]);
    expect(reviewLabel(complexes)).toBe('2 questions, 1 fiche et 1 animation à relire');
    expect(reviewLabel(chapters[1])).toBe('1 question à relire');
  });

  test('nothing once everything is verified', () => {
    setQuestions([verified]);
    setLibrary([verifiedFiche]);
    expect(reviewChapters()).toEqual([]);
  });

  test('the commands to copy', () => {
    expect(verifyCommand(qcm.id)).toBe(`npm run content:verify -- ${COMPLEXES}-q01`);
    expect(verifyChapterCommand(COMPLEXES)).toBe(
      `npm run content:verify -- --chapter ${COMPLEXES}`,
    );
  });
});

describe('the Relecture screen', () => {
  test('lists the chapters to review, by matière', async () => {
    await render(<RelectureScreen />);

    expect(screen.getByRole('header', { name: 'Relecture' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Maths' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Physique' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Anglais' })).not.toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Nombres complexes : 2 questions, 1 fiche et 1 animation à relire',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText(FILTRAGE)).toBeOnTheScreen();
  });

  test('a chapter shows every draft question with its answer, its traps and its explanation', async () => {
    await render(<RelectureScreen />);
    await press(/^Nombres complexes/);

    expect(screen.getByRole('header', { name: 'Nombres complexes' })).toBeOnTheScreen();
    expect(
      screen.getByText('2 questions, 1 fiche et 1 animation à relire. 1 question déjà vérifiée.'),
    ).toBeOnTheScreen();

    // The QCM: its id, the right answer marked and named, the error each wrong choice targets.
    expect(screen.getByText(qcm.id)).toBeOnTheScreen();
    expect(screen.getByText('1 / 2, difficulté 3 sur 5')).toBeOnTheScreen();
    expect(screen.getByText('✓  √2')).toBeOnTheScreen();
    expect(screen.getByText('Bonne réponse')).toBeOnTheScreen();
    expect(screen.getByText('✗  2')).toBeOnTheScreen();
    expect(screen.getByText('Erreur visée : oublie la racine')).toBeOnTheScreen();
    expect(screen.getByText('Erreur visée : non précisée')).toBeOnTheScreen();
    expect(screen.getByText('On calcule √(1² + 1²).')).toBeOnTheScreen();
    expect(screen.getAllByText('Source : Notes de cours de Léo. Licence : own.')).toHaveLength(1);

    // The question de cours: the expected answer.
    expect(screen.getByText(cours.id)).toBeOnTheScreen();
    expect(screen.getByText('Réponse attendue')).toBeOnTheScreen();
    expect(screen.getByText('z = r e^{iθ}')).toBeOnTheScreen();
    expect(screen.getByText('Avec r le module et θ un argument.')).toBeOnTheScreen();

    // Already verified, or of another chapter: not here.
    expect(screen.queryByText(verified.id)).not.toBeOnTheScreen();
    expect(screen.queryByText('Un passe-bas ?')).not.toBeOnTheScreen();
  });

  test('each question, fiche and animation has its exact content:verify command', async () => {
    await render(<RelectureScreen />);
    await press(/^Nombres complexes/);

    for (const id of [qcm.id, cours.id, draftFiche.slug, draftAnimation.slug]) {
      expect(screen.getByText(`npm run content:verify -- ${id}`)).toBeOnTheScreen();
    }
    expect(screen.queryByText(`npm run content:verify -- ${verified.id}`)).not.toBeOnTheScreen();
    expect(screen.queryByText('npm run content:verify -- deja-relue')).not.toBeOnTheScreen();
    expect(screen.getByText(`npm run content:verify -- --chapter ${COMPLEXES}`)).toBeOnTheScreen();
  });

  test('links to the draft fiche and animations of the chapter', async () => {
    await render(<RelectureScreen />);
    await press(/^Nombres complexes/);

    await fireEvent.press(screen.getByRole('link', { name: 'Fiche : Le module' }));
    expect(mockPush).toHaveBeenLastCalledWith('/fiche/mpsi-maths-nombres-complexes');
    await fireEvent.press(screen.getByRole('link', { name: 'Animation : Le cercle unité' }));
    expect(mockPush).toHaveBeenLastCalledWith('/animation/mpsi-maths-nombres-complexes-cercle');
    expect(screen.queryByRole('link', { name: 'Fiche : Déjà relue' })).not.toBeOnTheScreen();
  });

  test('back to the list of chapters', async () => {
    await render(<RelectureScreen />);
    await press(/^Fonction de transfert/);
    expect(screen.getByText('Un passe-bas ?')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('link', { name: '‹ Tous les chapitres' }));
    expect(screen.getByRole('header', { name: 'Relecture' })).toBeOnTheScreen();
    expect(
      within(screen.getByRole('button', { name: /^Fonction de transfert/ })).getByText(FILTRAGE),
    ).toBeOnTheScreen();
  });

  test('no draft: says how to import some', async () => {
    setQuestions([verified]);
    setLibrary([verifiedFiche]);
    await render(<RelectureScreen />);

    expect(screen.getByRole('header', { name: 'Rien à relire' })).toBeOnTheScreen();
    expect(screen.getByText('npm run content:import')).toBeOnTheScreen();
  });

  test('hidden in production: the address goes back home', async () => {
    const globals = globalThis as { __DEV__?: boolean };
    globals.__DEV__ = false;
    try {
      await render(<RelectureScreen />);
      expect(screen.getByText('redirect:/')).toBeOnTheScreen();
      expect(screen.queryByText('Relecture')).not.toBeOnTheScreen();
    } finally {
      globals.__DEV__ = true;
    }
  });
});
