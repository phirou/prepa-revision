import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ScheduledSession } from '../src/components/ScheduledSession';
import { resetReviewStore, REVIEWS_KEY } from '../src/lib/reviewStore';
import type { ReviewStates } from '../src/lib/scheduler';
import type { Question } from '../src/lib/types';

const question = (id: string): Question => ({
  id,
  chapter_id: 't-chapter',
  type: 'qcm',
  enonce: `Énoncé ${id}`,
  choices: [
    { texte: `juste-${id}`, correct: true },
    { texte: `faux-${id}`, correct: false },
  ],
  explication: `Explication ${id}`,
  difficulte: 1,
  statut: 'a_valider',
});

const bank = ['a', 'b', 'c'].map(question);

// Far from today in both directions, so the tests do not depend on the real date.
const PAST = '2000-01-01T00:00:00.000Z';
const FUTURE = '2999-01-01T00:00:00.000Z';

const seed = (states: ReviewStates) => AsyncStorage.setItem(REVIEWS_KEY, JSON.stringify(states));
const saved = async (): Promise<ReviewStates> =>
  JSON.parse((await AsyncStorage.getItem(REVIEWS_KEY)) ?? '{}');
const press = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));
/** How many times the review states were written (the activity log is saved next to them). */
const reviewSaves = () =>
  jest.mocked(AsyncStorage.setItem).mock.calls.filter(([key]) => key === REVIEWS_KEY).length;

beforeEach(async () => {
  await AsyncStorage.clear();
  resetReviewStore();
  jest.clearAllMocks();
});

test('serves the due question first, then new ones, and skips those not due yet', async () => {
  await seed({
    b: { box: 1, dueAt: PAST, lastResult: 'a_revoir', seenCount: 1 },
    c: { box: 3, dueAt: FUTURE, lastResult: 'juste', seenCount: 2 },
  });
  await render(<ScheduledSession bank={bank} onExit={jest.fn()} />);

  expect(await screen.findByText('Énoncé b')).toBeOnTheScreen();
  expect(screen.getByText('Question 1 / 2')).toBeOnTheScreen();

  await press('juste-b');
  await press('Suivante');

  expect(screen.getByText('Énoncé a')).toBeOnTheScreen();
  expect(screen.getByText('Question 2 / 2')).toBeOnTheScreen();
});

test('caps the session at the given size', async () => {
  await render(<ScheduledSession bank={bank} onExit={jest.fn()} size={2} />);

  expect(await screen.findByText('Question 1 / 2')).toBeOnTheScreen();
});

test('each answer updates and saves the box and due date of its question', async () => {
  await render(<ScheduledSession bank={bank} onExit={jest.fn()} />);
  expect(await screen.findByText('Énoncé a')).toBeOnTheScreen();

  await press('juste-a');
  await waitFor(() => expect(reviewSaves()).toBe(1));
  const afterFirst = await saved();
  expect(afterFirst.a).toMatchObject({ box: 2, lastResult: 'juste', seenCount: 1 });
  expect(Date.parse(afterFirst.a.dueAt)).toBeGreaterThan(Date.now());

  await press('Suivante');
  await press('faux-b');
  await waitFor(() => expect(reviewSaves()).toBe(2));
  const afterSecond = await saved();
  expect(afterSecond.a).toEqual(afterFirst.a);
  expect(afterSecond.b).toMatchObject({ box: 1, lastResult: 'a_revoir', seenCount: 1 });
  expect(Date.parse(afterSecond.b.dueAt)).toBeLessThanOrEqual(Date.now());

  // Answering does not reshuffle the session in progress.
  await press('Suivante');
  expect(screen.getByText('Énoncé c')).toBeOnTheScreen();
  expect(screen.getByText('Question 3 / 3')).toBeOnTheScreen();
});

test('says so when nothing is due and nothing is new', async () => {
  const later = { box: 2, dueAt: FUTURE, lastResult: 'juste', seenCount: 1 } as const;
  await seed({ a: later, b: later, c: later });
  const onExit = jest.fn();
  await render(<ScheduledSession bank={bank} onExit={onExit} />);

  expect(await screen.findByText('Tu es à jour')).toBeOnTheScreen();

  await press("Revenir à l'accueil");
  expect(onExit).toHaveBeenCalledTimes(1);
});
