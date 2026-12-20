// The Bibliothèque on screen: the list, the viewers, the links from home and correction.
import { fireEvent, render, screen } from '@testing-library/react-native';

import LibraryScreen from '../app/(tabs)/bibliotheque';
import { animation, draft, fiche, setLibrary } from '../testUtils/libraryFixture';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  },
}));

beforeEach(() => {
  mockPush.mockClear();
  setLibrary();
});

describe('library list', () => {
  const items = [
    fiche({ slug: 'module', title: 'Le module', chapter: 'dev-mpsi-maths-complexes' }),
    animation({ slug: 'cercle', title: 'Le cercle unité', chapter: 'dev-mpsi-maths-complexes' }),
    fiche({ slug: 'somme', title: 'Sommes classiques', chapter: 'dev-mpsi-maths-sommes' }),
  ];

  test('groups the items by chapter, in programme order', async () => {
    setLibrary(items);
    await render(<LibraryScreen />);

    expect(screen.getAllByRole('header').map((header) => header.props.children)).toEqual([
      'Bibliothèque',
      'Sommes',
      'Nombres complexes',
    ]);
    expect(screen.getByRole('link', { name: 'Fiche : Le module' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Animation : Le cercle unité' })).toBeOnTheScreen();
    expect(screen.getAllByText('✓ Vérifié par Léo')).toHaveLength(3);
  });

  test('filters by chapter with the chips', async () => {
    setLibrary(items);
    await render(<LibraryScreen />);

    expect(screen.getAllByRole('radio').map((chip) => chip.props.accessibilityLabel)).toEqual([
      'Tous',
      'Sommes',
      'Nombres complexes',
    ]);
    expect(screen.getByRole('radio', { name: 'Tous' })).toBeChecked();

    await fireEvent.press(screen.getByRole('radio', { name: 'Sommes' }));

    expect(screen.getByRole('radio', { name: 'Sommes' })).toBeChecked();
    expect(screen.getByRole('link', { name: 'Fiche : Sommes classiques' })).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'Fiche : Le module' })).not.toBeOnTheScreen();
    expect(
      screen.queryByRole('link', { name: 'Animation : Le cercle unité' }),
    ).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Tous' }));
    expect(screen.getByRole('link', { name: 'Fiche : Le module' })).toBeOnTheScreen();
  });

  test('a card opens its viewer', async () => {
    setLibrary(items);
    await render(<LibraryScreen />);

    await fireEvent.press(screen.getByRole('link', { name: 'Fiche : Le module' }));
    expect(mockPush).toHaveBeenCalledWith('/fiche/module');

    await fireEvent.press(screen.getByRole('link', { name: 'Animation : Le cercle unité' }));
    expect(mockPush).toHaveBeenCalledWith('/animation/cercle');
  });

  test('in development a draft is listed, with a "Brouillon" badge', async () => {
    setLibrary([draft(fiche())]);
    await render(<LibraryScreen />);

    expect(screen.getByRole('link', { name: 'Fiche : Le module' })).toBeOnTheScreen();
    expect(screen.getByText('Brouillon')).toBeOnTheScreen();
    expect(screen.queryByText(/Vérifié par/)).not.toBeOnTheScreen();
  });

  test('no chips when everything is in one chapter', async () => {
    setLibrary([fiche()]);
    await render(<LibraryScreen />);

    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  });

  test('empty state when there is nothing to show', async () => {
    await render(<LibraryScreen />);

    expect(screen.getByText('Fiches et animations : bientôt ici')).toBeOnTheScreen();
    expect(screen.queryByRole('link')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Lancer une session' }));
    expect(mockPush).toHaveBeenCalledWith('/session');
  });
});
