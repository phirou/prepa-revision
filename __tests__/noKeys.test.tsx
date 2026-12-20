// The app with no Supabase keys (tests, CI, forks): exactly the local app, account UI hidden.
// Nothing is mocked here except navigation: this is the real src/lib/supabase.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import CompteScreen from '../app/(tabs)/compte';
import HomeScreen from '../app/(tabs)/index';
import { RevisionSession } from '../src/components/RevisionSession';
import { getAuth, initAuth, resetAuthStore } from '../src/lib/auth';
import { flushReports, getQueuedReports, initReports, resetReports } from '../src/lib/reports';
import { getReviews, recordReview, resetReviewStore } from '../src/lib/reviewStore';
import { getSupabase, isSupabaseConfigured } from '../src/lib/supabase';
import { getSyncStatus, initSync, resetSyncStore, syncNow } from '../src/lib/sync';
import type { Question } from '../src/lib/types';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  },
}));

const question: Question = {
  id: 't-qcm-1',
  chapter_id: 't-chapter',
  type: 'qcm',
  enonce: 'Combien font 2 + 2 ?',
  choices: [
    { texte: '3', correct: false },
    { texte: '4', correct: true },
  ],
  explication: 'Deux plus deux font quatre.',
  difficulte: 1,
  statut: 'a_valider',
};

const press = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));

beforeEach(async () => {
  mockPush.mockClear();
  await AsyncStorage.clear();
  resetReviewStore();
  resetSyncStore();
  resetAuthStore();
  resetReports();
  // What the root layout does at app start.
  initSync();
  initAuth();
  initReports();
});

afterEach(() => {
  resetSyncStore();
  resetAuthStore();
  resetReports();
});

test('there is no client, and accounts are off', () => {
  expect(isSupabaseConfigured).toBe(false);
  expect(getSupabase()).toBeNull();
  expect(getAuth().status).toBe('disabled');
});

test('Home works as before and shows no account link', async () => {
  await render(<HomeScreen />);

  expect(await screen.findByText("0 question à revoir aujourd'hui")).toBeOnTheScreen();
  expect(screen.queryByRole('link', { name: 'Compte (optionnel)' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('link', { name: 'Mon compte' })).not.toBeOnTheScreen();

  await press('Réviser');
  expect(mockPush).toHaveBeenCalledWith('/session');
});

test('the account screen, opened by URL, offers no form', async () => {
  await render(<CompteScreen />);

  expect(screen.getByText(/Les comptes ne sont pas activés/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Créer mon compte' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Se connecter' })).not.toBeOnTheScreen();
});

test('the summary never invites to create an account', async () => {
  await render(
    <RevisionSession questions={[question]} onExit={jest.fn()} onCreateAccount={jest.fn()} />,
  );
  await press('4');
  await press('Terminer');

  expect(screen.getByText('Session terminée')).toBeOnTheScreen();
  expect(screen.queryByText('Crée un compte pour garder ta progression')).not.toBeOnTheScreen();
});

test('answers are saved locally, with nothing pending and nothing to sync', async () => {
  expect(await recordReview('q1', 'juste', new Date())).toBe(true);

  expect(getReviews().states.q1).toMatchObject({ box: 2, seenCount: 1 });
  expect(await syncNow()).toBe(false);
  expect(getSyncStatus().pending).toBe(0);
});

test('"Signaler une erreur" on the correction screen queues the report on the device', async () => {
  await render(<RevisionSession questions={[question]} onExit={jest.fn()} />);
  expect(screen.queryByRole('link', { name: 'Signaler une erreur' })).not.toBeOnTheScreen();

  await press('3'); // the correction is now on screen
  await fireEvent.press(screen.getByRole('link', { name: 'Signaler une erreur' }));

  expect(screen.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('radio', { name: 'Réponse' }));
  await fireEvent.changeText(
    screen.getByLabelText('Commentaire (optionnel)'),
    'La bonne réponse est 4.',
  );
  await press('Envoyer');

  expect(await screen.findByText("Merci, c'est noté.")).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Envoyer' })).not.toBeOnTheScreen();
  expect(await getQueuedReports()).toEqual([
    {
      id: expect.any(String),
      question_id: 't-qcm-1',
      type: 'reponse',
      description: 'La bonne réponse est 4.',
    },
  ]);
  // No keys: it stays queued, nothing is lost.
  expect(await flushReports()).toBe(1);
});
