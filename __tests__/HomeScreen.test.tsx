import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeScreen from '../app/(tabs)/index';
import { APP_NAME } from '../src/lib/appConfig';
import { resetReviewStore, REVIEWS_KEY } from '../src/lib/reviewStore';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

beforeEach(async () => {
  mockPush.mockClear();
  await AsyncStorage.clear();
  resetReviewStore();
});

test('Home shows the app name, a "Réviser" button and 0 due with no saved progress', async () => {
  await render(<HomeScreen />);

  expect(await screen.findByText("0 question à revoir aujourd'hui")).toBeOnTheScreen();
  expect(screen.getByText(APP_NAME)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Réviser' })).toBeOnTheScreen();
});

test('Home counts the saved questions that are due today', async () => {
  const state = (dueAt: string) => ({ box: 1, dueAt, lastResult: 'a_revoir', seenCount: 1 });
  await AsyncStorage.setItem(
    REVIEWS_KEY,
    JSON.stringify({
      'dev-q1': state('2000-01-01T00:00:00.000Z'), // due
      'dev-q3': state('2000-01-01T00:00:00.000Z'), // due
      'dev-q5': state('2999-01-01T00:00:00.000Z'), // not due yet
      'not-in-the-bank': state('2000-01-01T00:00:00.000Z'), // ignored
    }),
  );
  await render(<HomeScreen />);

  expect(await screen.findByText("2 questions à revoir aujourd'hui")).toBeOnTheScreen();
});

test('pressing "Réviser" navigates to /session', async () => {
  await render(<HomeScreen />);
  await screen.findByText("0 question à revoir aujourd'hui");

  await fireEvent.press(screen.getByRole('button', { name: 'Réviser' }));

  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(mockPush).toHaveBeenCalledWith('/session');
});
