import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeScreen from '../app/index';
import { APP_NAME } from '../src/lib/appConfig';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

beforeEach(() => mockPush.mockClear());

test('Home shows the app name and a "Réviser" button', async () => {
  await render(<HomeScreen />);

  expect(screen.getByText(APP_NAME)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Réviser' })).toBeOnTheScreen();
});

test('pressing "Réviser" navigates to /session', async () => {
  await render(<HomeScreen />);

  await fireEvent.press(screen.getByRole('button', { name: 'Réviser' }));

  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(mockPush).toHaveBeenCalledWith('/session');
});
