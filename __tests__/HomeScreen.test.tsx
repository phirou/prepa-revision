import { render, screen } from '@testing-library/react-native';

import HomeScreen from '../app/index';
import { APP_NAME } from '../src/lib/appConfig';

test('Home shows the app name and a "Réviser" button', async () => {
  await render(<HomeScreen />);

  expect(screen.getByText(APP_NAME)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Réviser' })).toBeOnTheScreen();
});
