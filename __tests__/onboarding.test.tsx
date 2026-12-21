import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import HomeScreen from '../app/(tabs)/index';
import { Onboarding } from '../src/components/Onboarding';
import { ParcoursPicker } from '../src/components/ParcoursPicker';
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
  type Parcours,
} from '../src/lib/onboarding';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false },
}));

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

    // MPSI and Maths to start with; the filières not open yet are announced, not selectable.
    expect(screen.getByRole('radio', { name: 'MPSI' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Maths' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'PCSI, bientôt' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'PTSI, bientôt' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'PCSI, bientôt' }));
    expect(screen.getByRole('radio', { name: 'MPSI' })).toBeChecked();

    await press('Continuer');
    expect(onDone).not.toHaveBeenCalled();
    await press('Commencer');

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(await saved()).toEqual({
      done: true,
      parcours: { filiere: 'mpsi', matieres: ['maths'] },
    });
  });

  test('MPSI or MP, then one or more matières', async () => {
    const onDone = jest.fn();
    await render(<Onboarding onDone={onDone} />);
    await press('Continuer');

    expect(screen.getByRole('radio', { name: 'MP' })).not.toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'MP' }));
    expect(screen.getByRole('radio', { name: 'MP' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'MPSI' })).not.toBeChecked();

    for (const matiere of ['Physique', 'SI', 'Anglais']) {
      expect(screen.getByRole('checkbox', { name: matiere })).not.toBeChecked();
    }
    // Ticked in any order, saved in the order of the programme.
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Anglais' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Physique' }));
    expect(screen.getByRole('checkbox', { name: 'Physique' })).toBeChecked();

    await press('Continuer');
    await press('Commencer');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(await saved()).toEqual({
      done: true,
      parcours: { filiere: 'mp', matieres: ['maths', 'physique', 'anglais'] },
    });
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
    expect(getOnboarding().parcours).toEqual(DEFAULT_PARCOURS);
    expect(parcoursLabel(getOnboarding().parcours)).toBe('MPSI, Maths');
    expect(await setParcours({ filiere: 'mp', matieres: ['maths', 'si'] })).toBe(true);

    resetOnboardingStore();
    await loadOnboarding();

    expect(getOnboarding()).toMatchObject({
      done: true,
      parcours: { filiere: 'mp', matieres: ['maths', 'si'] },
    });
    expect(parcoursLabel(getOnboarding().parcours)).toBe('MP, Maths et SI');
    expect(
      parcoursLabel({ filiere: 'mpsi', matieres: ['maths', 'physique', 'si', 'anglais'] }),
    ).toBe('MPSI, Maths, Physique, SI et Anglais');
  });

  test('at least one matière: the last one cannot be unticked', async () => {
    const onChange = jest.fn();
    const view = await render(
      <ParcoursPicker value={{ filiere: 'mpsi', matieres: ['maths'] }} onChange={onChange} />,
    );

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Maths' }));
    expect(onChange).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'SI' }));
    expect(onChange).toHaveBeenLastCalledWith({ filiere: 'mpsi', matieres: ['maths', 'si'] });

    // With two ticked, either can go.
    await view.rerender(
      <ParcoursPicker value={{ filiere: 'mpsi', matieres: ['maths', 'si'] }} onChange={onChange} />,
    );
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Maths' }));
    expect(onChange).toHaveBeenLastCalledWith({ filiere: 'mpsi', matieres: ['si'] });
  });

  test('only known matières are kept, in the order of the programme, never none', () => {
    expect(readParcours({ filiere: 'mp', matieres: ['anglais', 'chimie', 'maths'] })).toEqual({
      filiere: 'mp',
      matieres: ['maths', 'anglais'],
    });
    expect(readParcours({ filiere: 'mp', matieres: [] })).toEqual({
      filiere: 'mp',
      matieres: ['maths'],
    });
    expect(readParcours({ filiere: 'mp', matieres: 'maths' })).toEqual({
      filiere: 'mp',
      matieres: ['maths'],
    });
  });

  test('a course that is not open yet is never kept', () => {
    expect(readParcours({ filiere: 'pcsi', matiere: 'physique' })).toEqual(DEFAULT_PARCOURS);
    expect(readParcours({ filiere: 'unknown' })).toEqual(DEFAULT_PARCOURS);
    expect(readParcours(null)).toEqual(DEFAULT_PARCOURS);
  });
});

describe('someone who was onboarded before matières could be chosen', () => {
  const NOTICE = /Nouveau : tu peux choisir ta filière \(MPSI ou MP\) et tes matières/;
  const seed = (value: object) => AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(value));

  test('is put on MPSI + Maths, with a notice to show', async () => {
    await seed({ done: true, parcours: { filiere: 'mpsi', matiere: 'maths' } });
    await loadOnboarding();

    expect(getOnboarding()).toMatchObject({ done: true, parcours: DEFAULT_PARCOURS, notice: true });
    // Saved in today's shape; nothing but the device knows.
    await waitFor(async () =>
      expect(await saved()).toEqual({ done: true, parcours: DEFAULT_PARCOURS, notice: true }),
    );
  });

  test('the home says it once, and points to Compte', async () => {
    await seed({ done: true, parcours: { filiere: 'mpsi', matiere: 'maths' } });
    const home = await render(<HomeScreen />);

    expect(await screen.findByText(NOTICE)).toBeOnTheScreen();
    expect(screen.getByText(/Pour l’instant, tu révises MPSI, Maths\./)).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Changer dans Compte' })).toBeOnTheScreen();
    await waitFor(async () =>
      expect(await saved()).toEqual({ done: true, parcours: DEFAULT_PARCOURS }),
    );
    await home.unmount();

    resetOnboardingStore(); // the next launch
    await render(<HomeScreen />);
    await screen.findByText(/à revoir aujourd'hui/);
    expect(getOnboarding().notice).toBe(false);
    expect(screen.queryByText(NOTICE)).not.toBeOnTheScreen();
  });

  test('choosing a course in Compte ends the notice', async () => {
    await seed({ done: true });
    await loadOnboarding();
    expect(getOnboarding().notice).toBe(true);

    const next: Parcours = { filiere: 'mp', matieres: ['maths', 'physique'] };
    await setParcours(next);

    expect(getOnboarding()).toMatchObject({ parcours: next, notice: false });
    expect(await saved()).toEqual({ done: true, parcours: next });
  });

  test('a new user, or one who chose their matières, gets no notice', async () => {
    await loadOnboarding();
    expect(getOnboarding().notice).toBe(false);

    await completeOnboarding({ filiere: 'mpsi', matieres: ['maths'] });
    resetOnboardingStore();
    await loadOnboarding();
    expect(getOnboarding()).toMatchObject({ done: true, notice: false });

    await render(<HomeScreen />);
    await screen.findByText(/à revoir aujourd'hui/);
    expect(screen.queryByText(NOTICE)).not.toBeOnTheScreen();
  });
});
