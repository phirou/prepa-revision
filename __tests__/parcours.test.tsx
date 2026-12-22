// Filière and matières: what the user chose decides what the home, a session, the progression
// and the library show.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import LibraryScreen from '../app/(tabs)/bibliotheque';
import HomeScreen from '../app/(tabs)/index';
import ProgressScreen from '../app/(tabs)/progression';
import SessionScreen from '../app/session';
import { bankFor, questionBank } from '../src/lib/bank';
import { allChapters } from '../src/lib/catalog';
import {
  completeOnboarding,
  DEFAULT_PARCOURS,
  resetOnboardingStore,
  type Parcours,
} from '../src/lib/onboarding';
import { resetReviewStore, REVIEWS_KEY } from '../src/lib/reviewStore';
import { buildSession } from '../src/lib/scheduler';
import { contentQuestion, fiche, setLibrary, setQuestions } from '../testUtils/libraryFixture';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: jest.fn(),
    canGoBack: () => false,
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  SafeAreaView: jest.requireActual('react-native').View,
}));

const COMPLEXES = 'mpsi.maths.nombres-complexes';
const REDUCTION = 'mp.maths.reduction';
const PRINCIPE = 'mpsi.physique.premier-principe';
const SYNTHESIS = 'mpsi.anglais.synthesis-method';

const question = (chapter: string, n: number) =>
  contentQuestion({ id: `${chapter}-q0${n}`, chapter_id: chapter, enonce: `${chapter} n° ${n}` });

// As content:build writes them: in the order of the programme (matière, then chapter).
const QUESTIONS = [
  question(COMPLEXES, 1),
  question(COMPLEXES, 2),
  question(REDUCTION, 1),
  question(PRINCIPE, 1),
  question(PRINCIPE, 2),
  question(SYNTHESIS, 1),
];
const CATALOGUE = allChapters(false);
const ids = (questions: { id: string }[]) => questions.map((entry) => entry.id);
const course = (filiere: Parcours['filiere'], ...matieres: Parcours['matieres']): Parcours => ({
  filiere,
  matieres,
});
const DUE = { box: 1, dueAt: '2000-01-01T00:00:00.000Z', lastResult: 'a_revoir', seenCount: 1 };

beforeEach(async () => {
  mockPush.mockClear();
  mockReplace.mockClear();
  await AsyncStorage.clear();
  resetOnboardingStore();
  resetReviewStore();
  setQuestions(QUESTIONS);
  setLibrary();
});

afterAll(() => {
  setQuestions();
  setLibrary();
});

describe('the bank of a course', () => {
  test('MPSI + Maths: the maths chapters of MPSI only', () => {
    const bank = bankFor(course('mpsi', 'maths'), QUESTIONS, CATALOGUE);
    expect(ids(bank.questions)).toEqual([`${COMPLEXES}-q01`, `${COMPLEXES}-q02`]);
    expect(ids(bank.chapters)).toEqual([COMPLEXES]);
    expect(bank.elsewhere).toBe(false);
  });

  test('an MP student also revises the MPSI chapters', () => {
    const bank = bankFor(course('mp', 'maths'), QUESTIONS, CATALOGUE);
    expect(ids(bank.questions)).toEqual([
      `${COMPLEXES}-q01`,
      `${COMPLEXES}-q02`,
      `${REDUCTION}-q01`,
    ]);
    expect(ids(bank.chapters)).toEqual([COMPLEXES, REDUCTION]);
  });

  test('only the chosen matières', () => {
    const bank = bankFor(course('mpsi', 'physique'), QUESTIONS, CATALOGUE);
    expect(ids(bank.questions)).toEqual([`${PRINCIPE}-q01`, `${PRINCIPE}-q02`]);
    // A session draws from that bank: nothing of another matière can come up.
    const session = buildSession(bank.questions, {}, new Date());
    expect(session.length).toBeGreaterThan(0);
    expect(session.every((entry) => entry.chapter_id === PRINCIPE)).toBe(true);
  });

  test('several matières: one question of each in turn, in order inside each', () => {
    const bank = bankFor(course('mpsi', 'maths', 'physique', 'anglais'), QUESTIONS, CATALOGUE);
    expect(ids(bank.questions)).toEqual([
      `${COMPLEXES}-q01`,
      `${PRINCIPE}-q01`,
      `${SYNTHESIS}-q01`,
      `${COMPLEXES}-q02`,
      `${PRINCIPE}-q02`,
    ]);
    expect(ids(bank.chapters)).toEqual([COMPLEXES, PRINCIPE, SYNTHESIS]);
  });

  test('nothing in the chosen matière, but content elsewhere: said apart from "no content"', () => {
    expect(bankFor(course('mpsi', 'si'), QUESTIONS, CATALOGUE)).toEqual({
      questions: [],
      chapters: [],
      elsewhere: true,
    });
    expect(bankFor(course('mpsi', 'si'), [], CATALOGUE).elsewhere).toBe(false);
  });

  test('production with nothing verified: an empty bank, whatever the course', () => {
    setQuestions(QUESTIONS.map((entry) => ({ ...entry, verified: false })));
    const served = questionBank(false);
    expect(served).toEqual([]);
    expect(bankFor(DEFAULT_PARCOURS, served, CATALOGUE)).toEqual({
      questions: [],
      chapters: [],
      elsewhere: false,
    });
  });
});

describe('the home and a session follow the course', () => {
  beforeEach(async () => {
    await AsyncStorage.setItem(
      REVIEWS_KEY,
      JSON.stringify({
        [`${COMPLEXES}-q01`]: DUE,
        [`${PRINCIPE}-q01`]: DUE,
        [`${REDUCTION}-q01`]: DUE,
      }),
    );
  });

  test('due questions are counted in the chosen matières only', async () => {
    await completeOnboarding(course('mpsi', 'maths'));
    const home = await render(<HomeScreen />);
    expect(await screen.findByText("1 question à revoir aujourd'hui")).toBeOnTheScreen();
    await home.unmount();

    await completeOnboarding(course('mpsi', 'maths', 'physique'));
    const both = await render(<HomeScreen />);
    expect(await screen.findByText("2 questions à revoir aujourd'hui")).toBeOnTheScreen();
    await both.unmount();

    // MP: the MP chapter counts too.
    await completeOnboarding(course('mp', 'maths', 'physique'));
    await render(<HomeScreen />);
    expect(await screen.findByText("3 questions à revoir aujourd'hui")).toBeOnTheScreen();
  });

  test('a session asks questions of the chosen matières only', async () => {
    await completeOnboarding(course('mpsi', 'physique'));
    await render(<SessionScreen />);

    expect(await screen.findByText('Question 1 / 2')).toBeOnTheScreen();
    // The due one first.
    expect(screen.getByText(`${PRINCIPE} n° 1`)).toBeOnTheScreen();
    expect(screen.queryByText(`${COMPLEXES} n° 1`)).not.toBeOnTheScreen();
  });

  test('no question in the chosen matières: a clear message and a way to change them', async () => {
    await completeOnboarding(course('mpsi', 'si'));
    const home = await render(<HomeScreen />);

    expect(await screen.findByText('Pas encore de questions dans tes matières')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Réviser' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: 'Changer mes matières' }));
    expect(mockPush).toHaveBeenLastCalledWith('/compte');
    await home.unmount();

    await render(<SessionScreen />);
    expect(await screen.findByText('Pas encore de questions dans tes matières')).toBeOnTheScreen();
    expect(screen.queryByText(/Question 1/)).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: 'Changer mes matières' }));
    expect(mockReplace).toHaveBeenLastCalledWith('/compte');
  });
});

describe('progression', () => {
  test('one section per chosen matière, with the chapters that have questions', async () => {
    await completeOnboarding(course('mpsi', 'maths', 'physique', 'si'));
    await render(<ProgressScreen />);

    expect(await screen.findByRole('header', { name: 'Maths' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Physique' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'SI' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Anglais' })).not.toBeOnTheScreen();

    expect(screen.getByText('Nombres complexes')).toBeOnTheScreen();
    expect(screen.getByText('Travail, transfert thermique, premier principe')).toBeOnTheScreen();
    // An MP chapter, a matière not chosen, a chapter with no question: not listed.
    expect(screen.queryByText('Réduction des endomorphismes')).not.toBeOnTheScreen();
    expect(screen.queryByText('Synthesis: CCINP vs Centrale')).not.toBeOnTheScreen();
    expect(screen.getAllByText('0 %')).toHaveLength(2);
    // SI has no question yet.
    expect(
      screen.getAllByText('Les chapitres apparaîtront ici avec les premières questions.'),
    ).toHaveLength(1);
  });

  test('MP: the MPSI and the MP chapters', async () => {
    await completeOnboarding(course('mp', 'maths'));
    await render(<ProgressScreen />);

    expect(await screen.findByText('Réduction des endomorphismes')).toBeOnTheScreen();
    expect(screen.getByText('Nombres complexes')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Physique' })).not.toBeOnTheScreen();
  });
});

describe('Bibliothèque: by matière, then by chapter', () => {
  const items = [
    fiche({ slug: 'module', title: 'Le module', chapter: COMPLEXES }),
    fiche({ slug: 'reduction', title: 'Diagonaliser', chapter: REDUCTION }),
    fiche({ slug: 'principe', title: 'Premier principe', chapter: PRINCIPE }),
  ];
  const chips = () => screen.getAllByRole('radio').map((chip) => chip.props.accessibilityLabel);
  const headers = () => screen.getAllByRole('header').map((header) => header.props.children);

  test('opens on the first matière the user revises, with its chapters', async () => {
    setLibrary(items);
    await completeOnboarding(course('mpsi', 'maths'));
    await render(<LibraryScreen />);

    expect(chips()).toEqual([
      'Maths',
      'Physique',
      'Tous',
      'Nombres complexes',
      'Réduction des endomorphismes',
    ]);
    expect(screen.getByRole('radio', { name: 'Maths' })).toBeChecked();
    expect(headers()).toEqual([
      'Bibliothèque',
      'Nombres complexes',
      'Réduction des endomorphismes',
    ]);
    expect(screen.queryByRole('link', { name: 'Fiche : Premier principe' })).not.toBeOnTheScreen();
  });

  test('choosing a matière, then a chapter', async () => {
    setLibrary(items);
    await completeOnboarding(course('mpsi', 'maths'));
    await render(<LibraryScreen />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Réduction des endomorphismes' }));
    expect(screen.getByRole('link', { name: 'Fiche : Diagonaliser' })).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'Fiche : Le module' })).not.toBeOnTheScreen();

    // Another matière: its own chapters, and the chapter filter starts again from "all".
    await fireEvent.press(screen.getByRole('radio', { name: 'Physique' }));
    expect(screen.getByRole('link', { name: 'Fiche : Premier principe' })).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'Fiche : Diagonaliser' })).not.toBeOnTheScreen();
    expect(chips()).toEqual(['Maths', 'Physique']); // one chapter: no chapter chips

    await fireEvent.press(screen.getByRole('radio', { name: 'Maths' }));
    expect(screen.getByRole('radio', { name: 'Tous' })).toBeChecked();
    expect(screen.getByRole('link', { name: 'Fiche : Le module' })).toBeOnTheScreen();
  });

  test('someone who revises physique only starts on Physique', async () => {
    setLibrary(items);
    await completeOnboarding(course('mpsi', 'physique'));
    await render(<LibraryScreen />);

    expect(await screen.findByRole('link', { name: 'Fiche : Premier principe' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Physique' })).toBeChecked();
  });

  test('a single matière with items: no matière chips', async () => {
    setLibrary(items.slice(0, 2));
    await render(<LibraryScreen />);
    expect(chips()).toEqual(['Tous', 'Nombres complexes', 'Réduction des endomorphismes']);
  });
});
