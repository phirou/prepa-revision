// The appearance choice of Compte: "Automatique" (follow the device), "Clair" or "Sombre".
// Saved on the device only. It is a preference of this device, not of the account: signing
// out does not touch it.
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { palettes, THEME_KEY, type Scheme } from '../theme/tokens';
import { getJSON, setJSON } from './storage';

export type ThemePreference = 'auto' | Scheme;

export const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'auto', label: 'Automatique' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

let preference: ThemePreference = 'auto';
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function isPreference(value: unknown): value is ThemePreference {
  return value === 'auto' || value === 'light' || value === 'dark';
}

/** The theme to show: the override if there is one, else the device's, else light. */
export function resolveScheme(choice: ThemePreference, device: string | null | undefined): Scheme {
  if (choice !== 'auto') return choice;
  return device === 'dark' ? 'dark' : 'light';
}

/**
 * Web: the palettes are CSS variables (src/theme/tokens.ts). The override is an attribute on
 * <html>; without it the browser follows the device. Mirrors themeBootScript.
 */
function applyWebTheme(choice: ThemePreference) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const root = document.documentElement;
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (choice === 'auto') {
    root.removeAttribute('data-theme');
    metas.forEach((meta) => {
      const scheme = meta.getAttribute('data-scheme') === 'dark' ? 'dark' : 'light';
      meta.setAttribute('content', palettes[scheme].background);
    });
  } else {
    root.setAttribute('data-theme', choice);
    metas.forEach((meta) => meta.setAttribute('content', palettes[choice].background));
  }
}

function publish(next: ThemePreference) {
  if (next === preference) return;
  preference = next;
  listeners.forEach((listener) => listener());
}

export function getThemePreference(): ThemePreference {
  return preference;
}

/** Reads the saved choice, once. Safe to call from every screen. */
export function loadThemePreference(): Promise<void> {
  loading ??= getJSON<unknown>(THEME_KEY).then((saved) => {
    if (isPreference(saved)) publish(saved);
  });
  return loading;
}

/** Changes the choice, now and for the next launches. Resolves to false if the save failed. */
export async function setThemePreference(next: ThemePreference): Promise<boolean> {
  // Let a load in flight finish first, or it would bring the old choice back.
  await loadThemePreference();
  publish(next);
  applyWebTheme(next);
  return setJSON(THEME_KEY, next);
}

/** Forgets the in-memory copy, as an app restart does. Saved data is untouched. For tests. */
export function resetThemeStore() {
  preference = 'auto';
  loading = null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The appearance choice, live. */
export function useThemePreference(): ThemePreference {
  useEffect(() => {
    void loadThemePreference();
  }, []);
  return useSyncExternalStore(subscribe, getThemePreference, () => 'auto');
}
