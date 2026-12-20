import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import CompteScreen from '../app/(tabs)/compte';
import {
  getThemePreference,
  loadThemePreference,
  resetThemeStore,
  resolveScheme,
  setThemePreference,
} from '../src/lib/themeStore';
import { useScheme, useTheme } from '../src/theme';
import { palettes, THEME_KEY, themeBootScript, themeCss, type Palette } from '../src/theme/tokens';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false },
}));

beforeEach(async () => {
  await AsyncStorage.clear();
  resetThemeStore();
});

describe('which theme is shown', () => {
  test('"Automatique" follows the device; with no information, light', () => {
    expect(resolveScheme('auto', 'dark')).toBe('dark');
    expect(resolveScheme('auto', 'light')).toBe('light');
    expect(resolveScheme('auto', null)).toBe('light');
    expect(resolveScheme('auto', undefined)).toBe('light');
  });

  test('"Clair" and "Sombre" win over the device', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });
});

describe('the override chosen in Compte', () => {
  test('starts on "Automatique"', async () => {
    await loadThemePreference();
    expect(getThemePreference()).toBe('auto');
  });

  test.each(['light', 'dark', 'auto'] as const)('"%s" is saved and read back', async (choice) => {
    expect(await setThemePreference(choice)).toBe(true);
    expect(JSON.parse((await AsyncStorage.getItem(THEME_KEY)) ?? 'null')).toBe(choice);

    resetThemeStore(); // an app restart
    expect(getThemePreference()).toBe('auto');
    await loadThemePreference();
    expect(getThemePreference()).toBe(choice);
  });

  test('a corrupted saved value falls back to "Automatique"', async () => {
    await AsyncStorage.setItem(THEME_KEY, JSON.stringify('purple'));
    await loadThemePreference();
    expect(getThemePreference()).toBe('auto');
  });

  test('Compte offers the three choices and applies the one tapped', async () => {
    function Probe() {
      const scheme = useScheme();
      const { colors } = useTheme();
      return <Text>{`${scheme} ${colors.background}`}</Text>;
    }
    await render(
      <>
        <CompteScreen />
        <Probe />
      </>,
    );
    expect(screen.getByRole('radio', { name: 'Automatique' })).toBeChecked();

    await fireEvent.press(screen.getByRole('radio', { name: 'Sombre' }));

    expect(screen.getByRole('radio', { name: 'Sombre' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Automatique' })).not.toBeChecked();
    expect(await screen.findByText(`dark ${palettes.dark.background}`)).toBeOnTheScreen();
    expect(JSON.parse((await AsyncStorage.getItem(THEME_KEY)) ?? 'null')).toBe('dark');

    await fireEvent.press(screen.getByRole('radio', { name: 'Clair' }));
    expect(await screen.findByText(`light ${palettes.light.background}`)).toBeOnTheScreen();
  });
});

// WCAG 2.x relative luminance and contrast ratio.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Every [text, background] pair the components draw. */
const TEXT_PAIRS: [keyof Palette, keyof Palette][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'track'],
  ['text', 'accentSoft'],
  ['text', 'successSoft'],
  ['text', 'dangerSoft'],
  ['muted', 'background'],
  ['muted', 'surface'],
  ['muted', 'track'],
  ['accent', 'background'],
  ['accent', 'surface'],
  ['accent', 'accentSoft'],
  ['onAccent', 'accent'],
  ['onGold', 'gold'],
  ['goldText', 'background'],
  ['goldText', 'surface'],
  ['flameText', 'flameSoft'],
  ['success', 'background'],
  ['success', 'surface'],
  ['success', 'successSoft'],
  ['danger', 'background'],
  ['danger', 'surface'],
  ['danger', 'dangerSoft'],
  ['onToast', 'toast'],
];

/** Outlines and shapes that carry meaning: 3:1 is the floor (WCAG 1.4.11). */
const SHAPE_PAIRS: [keyof Palette, keyof Palette][] = [
  ['borderStrong', 'background'],
  ['borderStrong', 'surface'],
  ['accent', 'track'],
  ['success', 'track'],
  ['gold', 'goldTrack'], // the XP bar
];

describe.each(['light', 'dark'] as const)('%s palette, WCAG AA', (scheme) => {
  const palette = palettes[scheme];

  test.each(TEXT_PAIRS)('%s on %s is at least 4.5:1', (foreground, background) => {
    expect(contrast(palette[foreground], palette[background])).toBeGreaterThanOrEqual(4.5);
  });

  test.each(SHAPE_PAIRS)('%s on %s is at least 3:1', (foreground, background) => {
    expect(contrast(palette[foreground], palette[background])).toBeGreaterThanOrEqual(3);
  });
});

describe('the web stylesheet', () => {
  test('holds both palettes, the device rule and the override', () => {
    const css = themeCss();
    expect(css).toContain(`--c-background:${palettes.light.background}`);
    expect(css).toContain(`--c-background:${palettes.dark.background}`);
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css).toContain(':root[data-theme="dark"]');
    expect(css).toContain(':root:not([data-theme="light"])');
    expect(css).toContain(`--c-accent-soft:${palettes.light.accentSoft}`);
  });

  test('the boot script reads the same key the app saves', () => {
    expect(themeBootScript()).toContain(JSON.stringify(THEME_KEY));
    expect(themeBootScript()).toContain('data-theme');
  });
});
