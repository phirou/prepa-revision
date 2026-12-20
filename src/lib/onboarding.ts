// First launch: has the welcome been seen, and which course the user follows.
// Saved on this device only, never sent anywhere: it is not part of the account.
import { useEffect, useSyncExternalStore } from 'react';

import { getJSON, setJSON } from './storage';

export const ONBOARDING_KEY = 'onboarding.v1';

/** Only MPSI is open for now; the others are shown as "bientôt". */
export const FILIERES = [
  { value: 'mpsi', label: 'MPSI', available: true },
  { value: 'pcsi', label: 'PCSI', available: false },
  { value: 'ptsi', label: 'PTSI', available: false },
  { value: 'mp2i', label: 'MP2I', available: false },
  { value: 'bcpst', label: 'BCPST', available: false },
] as const;

export const MATIERES = [
  { value: 'maths', label: 'Maths', available: true },
  { value: 'physique', label: 'Physique', available: false },
] as const;

export type Filiere = (typeof FILIERES)[number]['value'];
export type Matiere = (typeof MATIERES)[number]['value'];

export type Parcours = { filiere: Filiere; matiere: Matiere };

export const DEFAULT_PARCOURS: Parcours = { filiere: 'mpsi', matiere: 'maths' };

export type OnboardingState = {
  /** The welcome has been finished or skipped: never show it again. */
  done: boolean;
  parcours: Parcours;
  /** False until the saved state has been read from the device. */
  loaded: boolean;
};

const INITIAL: OnboardingState = { done: false, parcours: DEFAULT_PARCOURS, loaded: false };

let state = INITIAL;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: OnboardingState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function isAvailable(options: readonly { value: string; available: boolean }[], value: unknown) {
  return options.some((option) => option.value === value && option.available);
}

/** A saved course, if it is one the app offers today; the default otherwise. */
export function readParcours(saved: unknown): Parcours {
  if (typeof saved !== 'object' || saved === null) return DEFAULT_PARCOURS;
  const { filiere, matiere } = saved as Record<string, unknown>;
  return {
    filiere: isAvailable(FILIERES, filiere) ? (filiere as Filiere) : DEFAULT_PARCOURS.filiere,
    matiere: isAvailable(MATIERES, matiere) ? (matiere as Matiere) : DEFAULT_PARCOURS.matiere,
  };
}

export function parcoursLabel({ filiere, matiere }: Parcours): string {
  const name = (options: readonly { value: string; label: string }[], value: string) =>
    options.find((option) => option.value === value)?.label ?? value;
  return `${name(FILIERES, filiere)}, ${name(MATIERES, matiere)}`;
}

export function getOnboarding(): OnboardingState {
  return state;
}

/** Reads the saved state from the device, once. Safe to call from every screen. */
export function loadOnboarding(): Promise<void> {
  loading ??= getJSON<unknown>(ONBOARDING_KEY).then((saved) => {
    const record = typeof saved === 'object' && saved !== null ? saved : {};
    publish({
      done: (record as Record<string, unknown>).done === true,
      parcours: readParcours((record as Record<string, unknown>).parcours),
      loaded: true,
    });
  });
  return loading;
}

function save(): Promise<boolean> {
  return setJSON(ONBOARDING_KEY, { done: state.done, parcours: state.parcours });
}

/** The welcome is over (finished or skipped). It will not be shown again on this device. */
export async function completeOnboarding(parcours?: Parcours): Promise<boolean> {
  await loadOnboarding();
  publish({ done: true, parcours: parcours ?? state.parcours, loaded: true });
  return save();
}

/** Changes the course later, from Compte. */
export async function setParcours(parcours: Parcours): Promise<boolean> {
  await loadOnboarding();
  publish({ ...state, parcours: readParcours(parcours), loaded: true });
  return save();
}

/**
 * Should the app open the welcome now? Only on a first launch, and only when the user arrives
 * on the home: a link to another page (confirmation email, privacy) is never hijacked.
 */
export function shouldOpenOnboarding(
  current: Pick<OnboardingState, 'done' | 'loaded'>,
  pathname: string,
): boolean {
  return current.loaded && !current.done && pathname === '/';
}

/** Forgets the in-memory copy, as an app restart does. Saved data is untouched. For tests. */
export function resetOnboardingStore() {
  state = INITIAL;
  loading = null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The onboarding state, live. `loaded` turns true once the device storage has been read. */
export function useOnboarding(): OnboardingState {
  useEffect(() => {
    void loadOnboarding();
  }, []);
  return useSyncExternalStore(subscribe, getOnboarding, () => INITIAL);
}
