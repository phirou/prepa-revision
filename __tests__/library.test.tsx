// The Bibliothèque on screen: the list, the viewers, the links from home and correction.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import LibraryScreen from '../app/(tabs)/bibliotheque';
import HomeScreen from '../app/(tabs)/index';
import AnimationScreen from '../app/animation/[slug]';
import FicheScreen from '../app/fiche/[slug]';
import { AnimationFrame, SANDBOX } from '../src/components/AnimationFrame.web';
import { FicheBody } from '../src/components/FicheBody.web';
import { RevisionSession } from '../src/components/RevisionSession';
import { sampleChapters } from '../src/data/sampleChapters';
import { sampleQuestions } from '../src/data/sampleQuestions';
import { animationUrl, currentChapterId, fitFrame, formatDate } from '../src/lib/library';
import { fontFaceCss } from '../src/lib/mathFonts';
import { getQueuedReports, resetReports } from '../src/lib/reports';
import { resetReviewStore, REVIEWS_KEY } from '../src/lib/reviewStore';
import type { Question } from '../src/lib/types';
import { animation, draft, fiche, setLibrary } from '../testUtils/libraryFixture';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockParams = { slug: 'module' };
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: jest.fn(),
    canGoBack: () => false,
  },
  useLocalSearchParams: () => mockParams,
}));

const realFetch = globalThis.fetch;

beforeEach(async () => {
  mockPush.mockClear();
  mockReplace.mockClear();
  setLibrary();
  resetReports();
  resetReviewStore();
  await AsyncStorage.clear();
});

afterEach(() => {
  globalThis.fetch = realFetch;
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

describe('fiche viewer', () => {
  test('shows the fiche, who checked it and when, and where it comes from', async () => {
    mockParams.slug = 'module';
    setLibrary([fiche()]);
    await render(<FicheScreen />);

    expect(screen.getByRole('header', { name: 'Le module' })).toBeOnTheScreen();
    expect(screen.getByText('Nombres complexes')).toBeOnTheScreen();
    expect(screen.getByText('✓ Vérifié par Léo, le 20 décembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('Source : Écrit par Léo')).toBeOnTheScreen();
  });

  test('a CC-BY item shows its attribution', async () => {
    mockParams.slug = 'module';
    setLibrary([
      fiche({
        licence: 'CC-BY 4.0',
        licenceKind: 'CC-BY',
        author: 'Jeanne Martin',
        source: 'Wikiversité, « Nombres complexes »',
      }),
    ]);
    await render(<FicheScreen />);

    expect(
      screen.getByText(
        'Jeanne Martin. Source : Wikiversité, « Nombres complexes ». Licence CC-BY 4.0.',
      ),
    ).toBeOnTheScreen();
  });

  test('"Signaler une erreur" files a report on library:<slug>', async () => {
    mockParams.slug = 'module';
    setLibrary([fiche()]);
    await render(<FicheScreen />);

    await fireEvent.press(screen.getByRole('link', { name: 'Signaler une erreur' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Explication' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Envoyer' }));

    expect(await screen.findByText("Merci, c'est noté.")).toBeOnTheScreen();
    expect(await getQueuedReports()).toEqual([
      {
        id: expect.any(String),
        question_id: 'library:module',
        type: 'explication',
        description: null,
      },
    ]);
  });

  test('an unknown fiche says so and leads back to the library', async () => {
    mockParams.slug = 'nope';
    setLibrary([fiche()]);
    await render(<FicheScreen />);

    expect(screen.getByText('Cette fiche n’est pas disponible')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Aller à la Bibliothèque' }));
    expect(mockReplace).toHaveBeenCalledWith('/bibliotheque');
  });

  test('web: the pre-rendered HTML goes in a .fiche block, with the theme stylesheet', async () => {
    const { container } = await render(<FicheBody html="<p>Pour <math><mi>z</mi></math>.</p>" />);

    const [block] = container.queryAll((node) => node.type === 'div');
    expect(block.props.className).toBe('fiche');
    expect(block.props.dangerouslySetInnerHTML).toEqual({
      __html: '<p>Pour <math><mi>z</mi></math>.</p>',
    });
    const [style] = container.queryAll((node) => node.type === 'style');
    expect(style.props.dangerouslySetInnerHTML.__html).toContain('var(--c-text)');
  });
});

describe('animation viewer', () => {
  test('the frame is sandboxed with exactly "allow-scripts"', async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      text: async () => '<p>animation</p>',
    })) as unknown as typeof fetch;
    const { container } = await render(
      <AnimationFrame
        url="/content/animations/cercle.html"
        title="Le cercle"
        width={320}
        height={180}
      />,
    );

    await waitFor(() =>
      expect(container.queryAll((node) => node.type === 'iframe')).toHaveLength(1),
    );
    const [frame] = container.queryAll((node) => node.type === 'iframe');
    expect(SANDBOX).toBe('allow-scripts');
    expect(frame.props.sandbox).toBe('allow-scripts');
    expect(frame.props.srcDoc).toBe('<p>animation</p>');
    expect(frame.props.title).toBe('Le cercle');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/content/animations/cercle.html',
      expect.anything(),
    );
    // Loading until the frame says it has loaded.
    expect(screen.getByText('Chargement de l’animation…')).toBeOnTheScreen();
    await fireEvent(frame, 'load');
    expect(screen.queryByText('Chargement de l’animation…')).not.toBeOnTheScreen();
  });

  test('a page that cannot be fetched shows a fallback with "Réessayer"', async () => {
    const fetchMock = jest.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const { container } = await render(
      <AnimationFrame
        url="/content/animations/cercle.html"
        title="Le cercle"
        width={320}
        height={180}
      />,
    );

    expect(await screen.findByText('L’animation n’a pas pu se charger')).toBeOnTheScreen();
    expect(container.queryAll((node) => node.type === 'iframe')).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('a page the server does not have also falls back', async () => {
    globalThis.fetch = jest.fn(async () => ({ ok: false, status: 404 })) as unknown as typeof fetch;
    await render(
      <AnimationFrame
        url="/content/animations/cercle.html"
        title="Le cercle"
        width={320}
        height={180}
      />,
    );
    expect(await screen.findByText('L’animation n’a pas pu se charger')).toBeOnTheScreen();
  });

  test('the screen has "Retour" at the bottom and the verified footer', async () => {
    mockParams.slug = 'cercle';
    setLibrary([animation()]);
    await render(<AnimationScreen />);

    expect(screen.getByRole('header', { name: 'Le cercle unité' })).toBeOnTheScreen();
    expect(screen.getByText('✓ Vérifié par Léo, le 20 décembre 2026')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Signaler une erreur' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retour' })).toBeOnTheScreen();
  });

  test('the frame keeps its aspect ratio in the space it has', () => {
    expect(fitFrame({ width: 360, height: 600 }, 16 / 9)).toEqual({ width: 360, height: 202 });
    expect(fitFrame({ width: 900, height: 400 }, 16 / 9)).toEqual({ width: 711, height: 400 });
    expect(fitFrame({ width: 360, height: 600 }, null)).toEqual({ width: 360, height: 600 });
  });

  test('a tall animation (a page made for a phone) gets the whole width on a phone', () => {
    // Phone: all the room, not 270 px at the exact 9:16 ratio.
    expect(fitFrame({ width: 359, height: 483 }, 9 / 16)).toEqual({ width: 359, height: 483 });
    // Wide screen: a phone's width, all the height.
    expect(fitFrame({ width: 1000, height: 700 }, 9 / 16)).toEqual({ width: 420, height: 700 });
    expect(fitFrame({ width: 1000, height: 1200 }, 3 / 4)).toEqual({ width: 900, height: 1200 });
  });

  test('an animation page is fetched where the app is served: root in dev, /prepa-revision on Pages', () => {
    const base = process.env.EXPO_BASE_URL;
    process.env.EXPO_BASE_URL = '/prepa-revision';
    try {
      // npm run web serves the app at the root, even though the build is configured for Pages.
      expect(animationUrl('cercle', '/animation/cercle')).toBe('/content/animations/cercle.html');
      expect(animationUrl('cercle', '/prepa-revision/animation/cercle')).toBe(
        '/prepa-revision/content/animations/cercle.html',
      );
    } finally {
      process.env.EXPO_BASE_URL = base;
    }
  });

  test('math fonts point at the files the app serves', () => {
    const css = fontFaceCss(
      [{ family: 'KaTeX_AMS', style: 'normal', weight: '400', file: 'KaTeX_AMS-Regular.woff2' }],
      '/prepa-revision/katex/fonts',
    );
    expect(css).toContain('font-family:KaTeX_AMS');
    expect(css).toContain('url(/prepa-revision/katex/fonts/KaTeX_AMS-Regular.woff2)');
    expect(css).not.toContain('http');
  });

  test('dates are written in French', () => {
    expect(formatDate('2026-12-20')).toBe('20 décembre 2026');
    expect(formatDate('2027-03-01')).toBe('1er mars 2027');
  });
});

describe('home: "À lire dans le métro"', () => {
  // A new user: nothing due; the next question of the bank is in "Nombres complexes".
  const complexes = 'dev-mpsi-maths-complexes';

  test('with 0 due, shows up to 2 verified items of the current chapter', async () => {
    setLibrary([
      fiche({ slug: 'a', title: 'Fiche A', chapter: complexes }),
      animation({ slug: 'b', title: 'Animation B', chapter: complexes }),
      fiche({ slug: 'c', title: 'Fiche C', chapter: complexes }),
      fiche({ slug: 'd', title: 'Fiche D', chapter: 'dev-mpsi-maths-sommes' }),
    ]);
    await render(<HomeScreen />);

    expect(await screen.findByText("0 question à revoir aujourd'hui")).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'À lire dans le métro' })).toBeOnTheScreen();
    const libraryLinks = screen
      .getAllByRole('link')
      .map((link) => link.props.accessibilityLabel)
      .filter((label: string) => /^(Fiche|Animation) :/.test(label));
    expect(libraryLinks).toEqual(['Animation : Animation B', 'Fiche : Fiche A']);
    await fireEvent.press(screen.getByRole('link', { name: 'Fiche : Fiche A' }));
    expect(mockPush).toHaveBeenCalledWith('/fiche/a');
  });

  test('nothing when questions are due', async () => {
    setLibrary([fiche({ chapter: complexes })]);
    const due = { box: 1, dueAt: '2000-01-01T00:00:00.000Z', lastResult: 'a_revoir', seenCount: 1 };
    await AsyncStorage.setItem(REVIEWS_KEY, JSON.stringify({ 'dev-q1': due }));
    await render(<HomeScreen />);

    expect(await screen.findByText("1 question à revoir aujourd'hui")).toBeOnTheScreen();
    expect(screen.queryByText('À lire dans le métro')).not.toBeOnTheScreen();
  });

  test('nothing when the library has no verified item for the chapter', async () => {
    setLibrary([draft(fiche({ chapter: complexes })), fiche({ chapter: 'dev-mpsi-maths-sommes' })]);
    await render(<HomeScreen />);

    expect(await screen.findByText("0 question à revoir aujourd'hui")).toBeOnTheScreen();
    expect(screen.queryByText('À lire dans le métro')).not.toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: /^Fiche/ })).not.toBeOnTheScreen();
  });

  test('the current chapter: the next question, else the first one not mastered', () => {
    const now = new Date();
    expect(currentChapterId(sampleQuestions, sampleChapters, {}, now)).toBe(complexes);

    const later = { box: 2, dueAt: '2999-01-01T00:00:00.000Z', lastResult: 'juste', seenCount: 1 };
    const mastered = { ...later, box: 4 };
    const allSeen = Object.fromEntries(
      sampleQuestions.map((question) => [
        question.id,
        question.chapter_id === 'dev-mpsi-maths-ensembles' ? mastered : later,
      ]),
    ) as Parameters<typeof currentChapterId>[2];
    expect(currentChapterId(sampleQuestions, sampleChapters, allSeen, now)).toBe(
      'dev-mpsi-maths-sommes',
    );
  });
});

describe('correction: "Voir la fiche"', () => {
  const question: Question = {
    id: 't-1',
    chapter_id: 'dev-mpsi-maths-complexes',
    type: 'qcm',
    enonce: 'Quel est le module de 1 + i ?',
    choices: [
      { texte: '√2', correct: true },
      { texte: '2', correct: false },
    ],
    explication: '|1 + i| = √2.',
    difficulte: 1,
    statut: 'a_valider',
  };

  test('links to the verified fiche of the chapter once the correction is shown', async () => {
    setLibrary([fiche({ slug: 'module' })]);
    await render(<RevisionSession questions={[question]} onExit={jest.fn()} />);
    expect(screen.queryByRole('link', { name: 'Voir la fiche' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '2' }));
    await fireEvent.press(screen.getByRole('link', { name: 'Voir la fiche' }));

    expect(mockPush).toHaveBeenCalledWith('/fiche/module');
  });

  test('no link without a verified fiche for the chapter', async () => {
    setLibrary([draft(fiche()), animation()]);
    await render(<RevisionSession questions={[question]} onExit={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: '2' }));

    expect(screen.getByRole('link', { name: 'Signaler une erreur' })).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'Voir la fiche' })).not.toBeOnTheScreen();
  });
});
