// The game layer on screen: home, session summary, progression, library, tab bar.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Animated } from 'react-native';

import LibraryScreen from '../app/(tabs)/bibliotheque';
import HomeScreen from '../app/(tabs)/index';
import ProgressScreen from '../app/(tabs)/progression';
import { ScheduledSession } from '../src/components/ScheduledSession';
import { streakLabel } from '../src/components/StreakChip';
import { TabBar } from '../src/components/TabBar';
import { ACTIVITY_KEY } from '../src/lib/activityStore';
import { setReducedMotionForTests, watchReducedMotion } from '../src/lib/motion';
import { dayKey, type ActivityLog } from '../src/lib/progress';
import { resetReviewStore, REVIEWS_KEY } from '../src/lib/reviewStore';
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

const press = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));

/** The local day, `back` days before today. */
function daysAgo(back: number): string {
  const now = new Date();
  return dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, 12));
}

function seedActivity(...days: [string, number, number][]) {
  const log: ActivityLog = Object.fromEntries(
    days.map(([day, answers, correct]) => [
      day,
      { day, answers, correct, updatedAt: new Date().toISOString() },
    ]),
  );
  return AsyncStorage.setItem(ACTIVITY_KEY, JSON.stringify(log));
}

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

beforeAll(async () => {
  // Let the device setting be read once (the mock says "motion allowed"), so that it cannot
  // arrive in the middle of a test and undo setReducedMotionForTests.
  watchReducedMotion();
  await Promise.resolve();
});

beforeEach(async () => {
  mockPush.mockClear();
  await AsyncStorage.clear();
  resetReviewStore();
  setReducedMotionForTests(false);
});

describe('home', () => {
  test('a new user sees level 1, an empty bar and no streak, said neutrally', async () => {
    await render(<HomeScreen />);

    expect(await screen.findByText('Niveau 1')).toBeOnTheScreen();
    expect(screen.getByText('0 / 100 XP')).toBeOnTheScreen();
    expect(screen.getByText('Pas de série en cours')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Réviser' })).toBeOnTheScreen();
  });

  test('shows the level, the XP to the next one and the current streak', async () => {
    // 12 correct yesterday (120 XP), 3 wrong today (6 XP) = 126 XP: level 2, 26 / 200.
    await seedActivity([daysAgo(1), 12, 12], [daysAgo(0), 3, 0]);
    await render(<HomeScreen />);

    expect(await screen.findByText('Niveau 2')).toBeOnTheScreen();
    expect(screen.getByText('26 / 200 XP')).toBeOnTheScreen();
    expect(screen.getByText('2 jours d’affilée')).toBeOnTheScreen();
  });

  test('a lost streak is shown without reproach', async () => {
    await seedActivity([daysAgo(5), 4, 4], [daysAgo(4), 4, 4]);
    await render(<HomeScreen />);

    expect(await screen.findByText('Pas de série en cours')).toBeOnTheScreen();
    expect(streakLabel(0)).toBe('Pas de série en cours');
    expect(streakLabel(1)).toBe('1 jour d’affilée');
  });
});

describe('session summary', () => {
  async function playOne(answer: string) {
    await render(<ScheduledSession bank={[question]} onExit={jest.fn()} />);
    await fireEvent.press(await screen.findByRole('button', { name: answer }));
    await press('Terminer');
  }

  test('a correct answer earns 10 XP, shown on the summary with the level', async () => {
    await playOne('4');

    expect(await screen.findByText('+10 XP')).toBeOnTheScreen();
    expect(await screen.findByText('10 / 100 XP')).toBeOnTheScreen();
    expect(screen.getByText('Niveau 1')).toBeOnTheScreen();
    expect(screen.queryByText(/atteint/)).not.toBeOnTheScreen();
    expect(screen.getByText('Session terminée')).toBeOnTheScreen();
  });

  test('a wrong answer still earns 2 XP', async () => {
    await playOne('3');

    expect(await screen.findByText('+2 XP')).toBeOnTheScreen();
    expect(await screen.findByText('2 / 100 XP')).toBeOnTheScreen();
  });

  test('passing a threshold during the session announces the new level', async () => {
    await seedActivity([daysAgo(1), 12, 9]); // 96 XP: 4 short of level 2
    await playOne('4');

    expect(await screen.findByText('Niveau 2 atteint !')).toBeOnTheScreen();
    expect(screen.getByText('6 / 200 XP')).toBeOnTheScreen();
  });

  test('with "reduce motion" on, nothing is animated', async () => {
    const spring = jest.spyOn(Animated, 'spring');
    const timing = jest.spyOn(Animated, 'timing');
    setReducedMotionForTests(true);

    await playOne('4');

    expect(await screen.findByText('+10 XP')).toBeOnTheScreen();
    expect(await screen.findByText('10 / 100 XP')).toBeOnTheScreen();
    expect(spring).not.toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
    spring.mockRestore();
    timing.mockRestore();
  });

  test('with motion allowed, the XP arrives with an animation', async () => {
    const spring = jest.spyOn(Animated, 'spring');

    await playOne('4');

    expect(await screen.findByText('+10 XP')).toBeOnTheScreen();
    expect(spring).toHaveBeenCalled();
    spring.mockRestore();
  });
});

describe('progression', () => {
  test('a brand new user is invited to revise, and sees what there is to earn', async () => {
    await render(<ProgressScreen />);

    expect(await screen.findByText('Ta progression commence ici')).toBeOnTheScreen();
    await press('Réviser');
    expect(mockPush).toHaveBeenCalledWith('/session');

    expect(screen.getByText('Nombres complexes')).toBeOnTheScreen();
    expect(screen.getAllByText('0 %')).toHaveLength(5);
    expect(
      screen.getByRole('button', { name: 'Première session, pas encore obtenu' }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Niveau 5, pas encore obtenu' })).toBeOnTheScreen();
  });

  test('shows level, XP, current and best streak, and mastery per chapter', async () => {
    await seedActivity(
      [daysAgo(9), 2, 2],
      [daysAgo(8), 2, 2],
      [daysAgo(7), 2, 2],
      [daysAgo(0), 5, 5],
    ); // 110 XP
    const mastered = {
      box: 5,
      dueAt: '2999-01-01T00:00:00.000Z',
      lastResult: 'juste',
      seenCount: 5,
    };
    // The sample chapter "Ensembles" has one question: dev-q4.
    await AsyncStorage.setItem(REVIEWS_KEY, JSON.stringify({ 'dev-q4': mastered }));
    await render(<ProgressScreen />);

    expect(await screen.findByText('Niveau 2')).toBeOnTheScreen();
    expect(screen.getByText('10 / 200 XP')).toBeOnTheScreen();
    expect(screen.getByText('110 XP au total')).toBeOnTheScreen();
    expect(screen.getByText('1 jour d’affilée')).toBeOnTheScreen();
    expect(screen.getByText('Record : 3 jours')).toBeOnTheScreen();
    expect(screen.getByText('100 %')).toBeOnTheScreen();
    expect(screen.queryByText('Ta progression commence ici')).not.toBeOnTheScreen();

    expect(screen.getByRole('button', { name: 'Première session, obtenu' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '3 jours d’affilée, obtenu' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Premier chapitre maîtrisé, obtenu' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: '7 jours d’affilée, pas encore obtenu' }),
    ).toBeOnTheScreen();
  });

  test('tapping a badge explains how to get it', async () => {
    await render(<ProgressScreen />);
    await screen.findByText('Ta progression commence ici');
    expect(screen.getByText('Touche un badge pour voir comment l’obtenir.')).toBeOnTheScreen();

    await press('100 bonnes réponses, pas encore obtenu');

    expect(screen.getByText('Donne 100 bonnes réponses au total.')).toBeOnTheScreen();
  });
});

test('Bibliothèque is an empty state for now', async () => {
  await render(<LibraryScreen />);

  expect(screen.getByText('Fiches et animations : bientôt ici')).toBeOnTheScreen();
});

describe('tab bar', () => {
  const routes = [
    { key: 'k-index', name: 'index' },
    { key: 'k-bibliotheque', name: 'bibliotheque' },
    { key: 'k-progression', name: 'progression' },
    { key: 'k-compte', name: 'compte' },
  ];
  const titles = ['Réviser', 'Bibliothèque', 'Progression', 'Compte'];
  const descriptors = Object.fromEntries(
    routes.map((route, index) => [route.key, { options: { title: titles[index] } }]),
  );

  test('has the four destinations, marks the current one, and navigates on tap', async () => {
    const navigateToTab = jest.fn();
    const emitter = { emit: jest.fn(() => ({ defaultPrevented: false })) };
    await render(
      <TabBar
        state={{ index: 0, routes }}
        descriptors={descriptors}
        emitter={emitter}
        navigateToTab={navigateToTab}
      />,
    );

    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual(titles);
    expect(screen.getByRole('tab', { name: 'Réviser' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Progression' })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('tab', { name: 'Progression' }));
    expect(navigateToTab).toHaveBeenCalledWith('k-progression');

    // Tapping the tab you are on does not navigate again.
    await fireEvent.press(screen.getByRole('tab', { name: 'Réviser' }));
    expect(navigateToTab).toHaveBeenCalledTimes(1);
  });
});
