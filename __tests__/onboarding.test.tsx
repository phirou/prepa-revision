import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { Onboarding } from '../src/components/Onboarding';
import {
  completeOnboarding,
  DEFAULT_PARCOURS,
  getOnboarding,
  loadOnboarding,
  ONBOARDING_KEY,
  parcoursLabel,
  readParcours,
  resetOnboardingStore,
  setParcours,
  shouldOpenOnboarding,
} from '../src/lib/onboarding';

const press = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));
const saved = async () => JSON.parse((await AsyncStorage.getItem(ONBOARDING_KEY)) ?? 'null');

beforeEach(async () => {
  await AsyncStorage.clear();
  resetOnboardingStore();
});

describe('when the welcome opens', () => {
  test('on a first launch, from the home, once the saved state is known', async () => {
    expect(shouldOpenOnboarding(getOnboarding(), '/')).toBe(false); // not read yet: no flash
    await loadOnboarding();
    expect(shouldOpenOnboarding(getOnboarding(), '/')).toBe(true);
  });

  test('never on another page: an email link is not hijacked', async () => {
    await loadOnboarding();
    expect(shouldOpenOnboarding(getOnboarding(), '/compte')).toBe(false);
    expect(shouldOpenOnboarding(getOnboarding(), '/nouveau-mot-de-passe')).toBe(false);
    expect(shouldOpenOnboarding(getOnboarding(), '/confidentialite')).toBe(false);
  });

  test('only once: finished, it does not come back after a restart', async () => {
    await completeOnboarding();
    expect(shouldOpenOnboarding(getOnboarding(), '/')).toBe(false);

    resetOnboardingStore(); // an app restart
    await loadOnboarding();
    expect(getOnboarding().done).toBe(true);
    expect(shouldOpenOnboarding(getOnboarding(), '/')).toBe(false);
  });
});

describe('the welcome screens', () => {
  test('"Passer" is there on each of the three screens', async () => {
    await render(<Onboarding onDone={jest.fn()} />);

    expect(screen.getByText('Révise pendant tes temps morts')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Passer' })).toBeOnTheScreen();

    await press('Continuer');
    expect(screen.getByText('Ta filière')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Passer' })).toBeOnTheScreen();

    await press('Continuer');
    expect(screen.getByText('C’est prêt')).toBeOnTheScreen();
    expect(screen.getByText(/Le compte est optionnel/)).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Passer' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuer' })).not.toBeOnTheScreen();
  });

  test('skipping on the first screen ends the welcome for good', async () => {
    const onDone = jest.fn();
    await render(<Onboarding onDone={onDone} />);

    await fireEvent.press(screen.getByRole('link', { name: 'Passer' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(getOnboarding().done).toBe(true);
    expect(await saved()).toEqual({ done: true, parcours: DEFAULT_PARCOURS });
  });

  test('going through to "Commencer" saves the choice, on the device only', async () => {
    const onDone = jest.fn();
    await render(<Onboarding onDone={onDone} />);
    await press('Continuer');

    // MPSI and Maths are open; the rest is announced, not selectable.
    expect(screen.getByRole('radio', { name: 'MPSI' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Maths' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'PCSI, bientôt' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'PTSI, bientôt' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'PCSI, bientôt' }));
    expect(screen.getByRole('radio', { name: 'MPSI' })).toBeChecked();

    await press('Continuer');
    expect(onDone).not.toHaveBeenCalled();
    await press('Commencer');

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(await saved()).toEqual({ done: true, parcours: { filiere: 'mpsi', matiere: 'maths' } });
  });

  test('"Retour" goes back one screen', async () => {
    await render(<Onboarding onDone={jest.fn()} />);
    expect(screen.queryByRole('link', { name: 'Retour' })).not.toBeOnTheScreen();

    await press('Continuer');
    await fireEvent.press(screen.getByRole('link', { name: 'Retour' }));

    expect(screen.getByText('Révise pendant tes temps morts')).toBeOnTheScreen();
  });
});

describe('the chosen course', () => {
  test('can be changed later and is read back after a restart', async () => {
    await completeOnboarding();
    expect(await setParcours({ filiere: 'mpsi', matiere: 'maths' })).toBe(true);

    resetOnboardingStore();
    await loadOnboarding();

    expect(getOnboarding()).toMatchObject({ done: true, parcours: DEFAULT_PARCOURS });
    expect(parcoursLabel(getOnboarding().parcours)).toBe('MPSI, Maths');
  });

  test('a course that is not open yet is never kept', () => {
    expect(readParcours({ filiere: 'pcsi', matiere: 'physique' })).toEqual(DEFAULT_PARCOURS);
    expect(readParcours({ filiere: 'unknown' })).toEqual(DEFAULT_PARCOURS);
    expect(readParcours(null)).toEqual(DEFAULT_PARCOURS);
  });
});
