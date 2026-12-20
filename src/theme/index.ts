// The theme, as components use it (see DESIGN.md).
//
//   const useStyles = createStyles((t) => ({ box: { backgroundColor: t.colors.surface } }));
//   function Box() { const styles = useStyles(); ... }
//
// Native: light or dark palette, from the device setting or the override chosen in Compte.
// Web: one palette made of CSS variables; the browser switches them (first paint included).
import { useColorScheme, Platform, StyleSheet } from 'react-native';
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';

import { resolveScheme, useThemePreference } from '../lib/themeStore';
import {
  colorVariable,
  fontNames,
  palettes,
  shadowTokens,
  shadowVariable,
  typeScale,
  type Palette,
  type Scheme,
  type Shadows,
} from './tokens';

export { ledge, maxContentWidth, minTouch, radius, spacing, tapTarget } from './tokens';
export type { Palette, Scheme } from './tokens';

export type Theme = { colors: Palette; shadows: Shadows };

function mapKeys<T extends object>(source: T, value: (key: keyof T) => string): T {
  return Object.fromEntries(
    Object.keys(source).map((key) => [key, value(key as keyof T)]),
  ) as unknown as T;
}

const NATIVE_THEMES: Record<Scheme, Theme> = {
  light: { colors: palettes.light, shadows: shadowTokens.light },
  dark: { colors: palettes.dark, shadows: shadowTokens.dark },
};

const WEB_THEME: Theme = {
  colors: mapKeys(palettes.light, (name) => `var(${colorVariable(name)})`),
  shadows: mapKeys(shadowTokens.light, (name) => `var(${shadowVariable(name)})`),
};

/** The theme to show on this device right now, as "light" or "dark". */
export function useScheme(): Scheme {
  const preference = useThemePreference();
  const device = useColorScheme();
  return resolveScheme(preference, device);
}

/** The colors and shadows to draw with. Re-renders when the theme changes. */
export function useTheme(): Theme {
  const scheme = useScheme();
  return Platform.OS === 'web' ? WEB_THEME : NATIVE_THEMES[scheme];
}

// Web needs a fallback stack: until the font file arrives the browser would use a serif.
const WEB_FALLBACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function family(name: keyof typeof fontNames): string {
  return Platform.OS === 'web' ? `${fontNames[name]}, ${WEB_FALLBACK}` : fontNames[name];
}

type TextRole = keyof typeof typeScale;

/**
 * Text styles, one per role. Each weight is its own font file: never add `fontWeight` on top
 * (it would fake a bold, or fall back to the system font on Android).
 */
export const text = Object.fromEntries(
  Object.entries(typeScale).map(([role, { font, fontSize, lineHeight }]) => [
    role,
    { fontFamily: family(font), fontSize, lineHeight },
  ]),
) as Record<TextRole, { fontFamily: string; fontSize: number; lineHeight: number }>;

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * Styles that depend on the theme. Returns a hook; the styles are built once per theme.
 */
export function createStyles<T extends NamedStyles<T>>(factory: (theme: Theme) => T): () => T {
  const cache = new WeakMap<Theme, T>();
  return function useStyles() {
    const theme = useTheme();
    let styles = cache.get(theme);
    if (!styles) {
      styles = StyleSheet.create(factory(theme));
      cache.set(theme, styles);
    }
    return styles;
  };
}
