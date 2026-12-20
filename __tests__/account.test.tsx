import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import CompteScreen from '../app/compte';
import HomeScreen from '../app/index';
import { RevisionSession } from '../src/components/RevisionSession';
import { deleteAccountAndClear } from '../src/lib/account';
import {
  authErrorMessage,
  buildWebUrl,
  getAuth,
  initAuth,
  resetAuthStore,
  validateSignUp,
} from '../src/lib/auth';
import { getReviews, recordReview, resetReviewStore } from '../src/lib/reviewStore';
import { getSupabase } from '../src/lib/supabase';
import { resetSyncStore } from '../src/lib/sync';
import type { Question } from '../src/lib/types';
import { createFakeSupabase, type FakeSupabase } from '../testUtils/fakeSupabase';

jest.mock('../src/lib/supabase', () => ({ isSupabaseConfigured: true, getSupabase: jest.fn() }));
jest.mock('expo-linking', () => ({ createURL: (path: string) => `prepa-revision://${path}` }));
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

const NUDGE = 'Crée un compte pour garder ta progression';
const press = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

let fake: FakeSupabase;

beforeEach(async () => {
  mockPush.mockClear();
  await AsyncStorage.clear();
  resetReviewStore();
  resetSyncStore();
  resetAuthStore();
  fake = createFakeSupabase();
  jest.mocked(getSupabase).mockReturnValue(fake.client as never);
  initAuth();
});

afterEach(() => {
  resetSyncStore();
  resetAuthStore();
});

describe('messages and validation', () => {
  test('Supabase errors become clear French sentences, never the raw error', () => {
    expect(
      authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' }),
    ).toBe('E-mail ou mot de passe incorrect.');
    expect(authErrorMessage({ code: 'email_not_confirmed' })).toMatch(/pas encore confirmé/);
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', status: 0 })).toMatch(
      /Pas de connexion/,
    );
    expect(authErrorMessage(new TypeError('Failed to fetch'))).toMatch(/Pas de connexion/);
    expect(authErrorMessage({ code: 'something_new', message: 'raw internal text' })).toBe(
      'Une erreur est survenue. Réessaie dans un instant.',
    );
  });

  test('sign-up needs an email, 8 characters, matching passwords and the checkbox', () => {
    const form = { email: 'a@b.fr', password: 'longenough', confirm: 'longenough', accepted: true };

    expect(validateSignUp(form)).toBeNull();
    expect(validateSignUp({ ...form, email: 'not-an-email' })).toMatch(/e-mail/);
    expect(validateSignUp({ ...form, password: '1234567', confirm: '1234567' })).toMatch(/8/);
    expect(validateSignUp({ ...form, confirm: 'different' })).toMatch(/identiques/);
    expect(validateSignUp({ ...form, accepted: false })).toBe('Coche la case pour continuer.');
  });

  test('email links are built from the current origin and the base path', () => {
    expect(buildWebUrl('https://phirou.github.io', '/prepa-revision', '/compte')).toBe(
      'https://phirou.github.io/prepa-revision/compte',
    );
    expect(buildWebUrl('http://localhost:8081', '', '/nouveau-mot-de-passe')).toBe(
      'http://localhost:8081/nouveau-mot-de-passe',
    );
  });
});

describe('account screen', () => {
  test('sign-up is blocked until the checkbox is ticked, and sends only email and password', async () => {
    await render(<CompteScreen />);
    await screen.findByRole('button', { name: 'Créer mon compte' });

    await type('E-mail', 'eleve@example.test');
    await type('Mot de passe (8 caractères minimum)', 'motdepasse');
    await type('Confirme le mot de passe', 'motdepasse');
    await press('Créer mon compte');

    expect(screen.getByText('Coche la case pour continuer.')).toBeOnTheScreen();
    expect(fake.client.auth.signUp).not.toHaveBeenCalled();

    await fireEvent.press(
      screen.getByRole('checkbox', { name: "J'ai 15 ans ou plus, ou l'accord d'un parent" }),
    );
    await press('Créer mon compte');

    expect(await screen.findByText(/ouvre le lien de confirmation/)).toBeOnTheScreen();
    // Exactly this: no age, no checkbox, no profile field.
    expect(fake.client.auth.signUp).toHaveBeenCalledWith({
      email: 'eleve@example.test',
      password: 'motdepasse',
      options: { emailRedirectTo: 'prepa-revision:///compte' },
    });
  });

  test('a wrong password shows a clear message; the right one shows the signed-in panel', async () => {
    await render(<CompteScreen />);
    await fireEvent.press(await screen.findByRole('link', { name: "J'ai déjà un compte" }));
    await type('E-mail', 'eleve@example.test');
    await type('Mot de passe', 'mauvais');

    fake.state.authError = { code: 'invalid_credentials' };
    await press('Se connecter');
    expect(await screen.findByText('E-mail ou mot de passe incorrect.')).toBeOnTheScreen();

    fake.state.authError = null;
    await press('Se connecter');
    expect(await screen.findByText('eleve@example.test')).toBeOnTheScreen();
    expect(screen.getByText('Synchronisé')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeOnTheScreen();
  });

  test('"Supprimer mon compte" asks for confirmation, then deletes and signs out', async () => {
    fake.signIn('alice', 'alice@example.test');
    await render(<CompteScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Supprimer mon compte' }));

    expect(screen.getByText('Supprimer mon compte ?')).toBeOnTheScreen();
    expect(fake.state.rpcCalls).toEqual([]);

    await press('Supprimer définitivement');

    await waitFor(() => expect(getAuth().status).toBe('signedOut'));
    expect(fake.state.rpcCalls).toEqual(['delete_my_account']);
  });
});

describe('account deletion', () => {
  test('deletes on the server, signs out and erases the progress of the device', async () => {
    fake.signIn('alice');
    await recordReview('q1', 'juste', new Date());

    expect(await deleteAccountAndClear()).toEqual({ ok: true });

    expect(fake.state.rpcCalls).toEqual(['delete_my_account']);
    expect(getAuth().status).toBe('signedOut');
    expect(getReviews().states).toEqual({});
  });

  test('offline: fails with a clear message and erases nothing', async () => {
    fake.signIn('alice');
    await recordReview('q1', 'juste', new Date());
    fake.state.online = false;

    const result = await deleteAccountAndClear();

    expect(result).toEqual({ ok: false, message: expect.stringMatching(/Pas de connexion/) });
    expect(getAuth().status).toBe('signedIn');
    expect(Object.keys(getReviews().states)).toEqual(['q1']);
  });
});

describe('invitations to create an account', () => {
  async function finishSession(onCreateAccount = jest.fn()) {
    await render(
      <RevisionSession
        questions={[question]}
        onExit={jest.fn()}
        onCreateAccount={onCreateAccount}
      />,
    );
    await press('4');
    await press('Terminer');
    return onCreateAccount;
  }

  test('the summary shows one light, dismissable line to a signed-out user', async () => {
    const onCreateAccount = await finishSession();

    await fireEvent.press(await screen.findByText(NUDGE));
    expect(onCreateAccount).toHaveBeenCalledTimes(1);

    await press('Masquer');
    expect(screen.queryByText(NUDGE)).not.toBeOnTheScreen();
    // The summary itself is never blocked by it.
    expect(screen.getByText('Session terminée')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: "Revenir à l'accueil" })).toBeOnTheScreen();
  });

  test('the summary shows nothing once signed in', async () => {
    fake.signIn('alice');
    await finishSession();

    expect(screen.getByText('Session terminée')).toBeOnTheScreen();
    expect(screen.queryByText(NUDGE)).not.toBeOnTheScreen();
  });

  test('Home links to the optional account', async () => {
    await render(<HomeScreen />);

    await fireEvent.press(await screen.findByRole('link', { name: 'Compte (optionnel)' }));

    expect(mockPush).toHaveBeenCalledWith('/compte');
  });
});
