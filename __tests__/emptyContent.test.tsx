// Production with 0 verified questions: every screen says "Le contenu arrive bientôt". Never a
// crash, never an empty session. (That production serves nothing unverified, and never the dev
// sample, is tested in questions.test.tsx and parcours.test.tsx.)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeScreen from '../app/(tabs)/index';
import ProgressScreen from '../app/(tabs)/progression';
import SessionScreen from '../app/session';
import { resetReviewStore, REVIEWS_KEY } from '../src/lib/reviewStore';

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
// What useBank() gives in a production build where nothing is verified yet.
const mockEmptyBank = { questions: [], chapters: [], elsewhere: false, loaded: true };
jest.mock('../src/lib/useBank', () => ({ useBank: () => mockEmptyBank }));

const TITLE = 'Le contenu arrive bientôt';
const BODY =
  'Les questions sont en cours de relecture. Elles arrivent ici dès qu’elles sont vérifiées.';

beforeEach(async () => {
  mockPush.mockClear();
  mockReplace.mockClear();
  await AsyncStorage.clear();
  resetReviewStore();
});

test('the home says so, with no session to start', async () => {
  await render(<HomeScreen />);

  expect(await screen.findByRole('header', { name: TITLE })).toBeOnTheScreen();
  expect(screen.getByText(BODY)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Réviser' })).not.toBeOnTheScreen();
  expect(screen.queryByText(/à revoir aujourd'hui/)).not.toBeOnTheScreen();
  expect(screen.queryByRole('link', { name: 'Changer mes matières' })).not.toBeOnTheScreen();
});

test('a session opened by its address is never empty: a message and a way back', async () => {
  await render(<SessionScreen />);

  expect(screen.getByRole('header', { name: TITLE })).toBeOnTheScreen();
  expect(screen.getByText(BODY)).toBeOnTheScreen();
  expect(screen.queryByText(/Question 1/)).not.toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: "Revenir à l'accueil" }));
  expect(mockReplace).toHaveBeenCalledWith('/');
});

test('the progression of a new user says so, and still shows the badges', async () => {
  await render(<ProgressScreen />);

  expect(await screen.findByRole('header', { name: TITLE })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Réviser' })).not.toBeOnTheScreen();
  expect(screen.queryByText('0 %')).not.toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'Première session, pas encore obtenu' }),
  ).toBeOnTheScreen();
});

test('reviews saved for questions that are gone do not bring anything back', async () => {
  await AsyncStorage.setItem(
    REVIEWS_KEY,
    JSON.stringify({
      'dev-q1': { box: 1, dueAt: '2000-01-01T00:00:00.000Z', lastResult: 'a_revoir', seenCount: 1 },
    }),
  );
  await render(<HomeScreen />);

  expect(await screen.findByRole('header', { name: TITLE })).toBeOnTheScreen();
  expect(screen.queryByText(/à revoir aujourd'hui/)).not.toBeOnTheScreen();
  // Kept on the device, not deleted.
  expect(JSON.parse((await AsyncStorage.getItem(REVIEWS_KEY)) ?? '{}')).toHaveProperty('dev-q1');
});
