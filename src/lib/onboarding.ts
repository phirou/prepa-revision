// First launch: has the welcome been seen, and which course the user follows (a filière and
// the matières to revise). Saved on this device only, never sent anywhere: it is not part of
// the account.
import { useEffect, useSyncExternalStore } from 'react';

import { FILIERES, filiereLabel, matiereLabel, MATIERES } from './catalog';
import { getJSON, setJSON } from './storage';
import type { Filiere, Matiere } from './types';

export const ONBOARDING_KEY = 'onboarding.v1';

/** Announced, not open yet: shown as "bientôt" and not selectable. */
const SOON = [
  { value: 'pcsi', label: 'PCSI' },
  { value: 'ptsi', label: 'PTSI' },
  { value: 'mp2i', label: 'MP2I' },
  { value: 'bcpst', label: 'BCPST' },
];

/** The filières of content/catalog.json are open (MPSI, MP); the others are "bientôt". */
export const FILIERE_OPTIONS: readonly { value: string; label: string; available: boolean }[] = [
  ...FILIERES.map(({ id, label }) => ({ value: id, label, available: true })),
  ...SOON.map((option) => ({ ...option, available: false })),
];

/** The matières of content/catalog.json: one or more can be chosen. */
export const MATIERE_OPTIONS: readonly { value: Matiere; label: string }[] = MATIERES.map(
  ({ id, label }) => ({ value: id, label }),
);

export type { Filiere, Matiere };

/** What the user revises. An MP student also revises the MPSI chapters (see catalog.ts). */
export type Parcours = { filiere: Filiere; matieres: Matiere[] };

export const DEFAULT_PARCOURS: Parcours = { filiere: 'mpsi', matieres: ['maths'] };

export type OnboardingState = {
  /** The welcome has been finished or skipped: never show it again. */
  done: boolean;
  parcours: Parcours;
  /**
   * The course was set for the user (someone onboarded before matières could be chosen, now on
   * MPSI + Maths): the home says so once, and points to Compte.
   */
  notice: boolean;
  /** False until the saved state has been read from the device. */
  loaded: boolean;
};

const INITIAL: OnboardingState = {
  done: false,
  parcours: DEFAULT_PARCOURS,
  notice: false,
  loaded: false,
};

let state = INITIAL;
let loading: Promise<void> | null = null;
/** The notice has been on screen: it is no longer saved, so it does not come back. */
let noticeSeen = false;
const listeners = new Set<() => void>();

function publish(next: OnboardingState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function hasMatieres(saved: unknown): boolean {
  return (
    typeof saved === 'object' &&
    saved !== null &&
    Array.isArray((saved as Record<string, unknown>).matieres)
  );
}

/**
 * A saved course, kept to what the app offers today: an open filière, known matières (in the
 * order of the programme, at least one). Anything else falls back on the default.
 */
export function readParcours(saved: unknown): Parcours {
  if (typeof saved !== 'object' || saved === null) return DEFAULT_PARCOURS;
  const { filiere, matieres } = saved as Record<string, unknown>;
  const chosen = Array.isArray(matieres)
    ? MATIERES.map((matiere) => matiere.id).filter((id) => matieres.includes(id))
    : [];
  return {
    filiere: FILIERES.some((option) => option.id === filiere)
      ? (filiere as Filiere)
      : DEFAULT_PARCOURS.filiere,
    matieres: chosen.length > 0 ? chosen : DEFAULT_PARCOURS.matieres,
  };
}

/** "MPSI, Maths et Physique". */
export function parcoursLabel({ filiere, matieres }: Parcours): string {
  const names = matieres.map(matiereLabel);
  const last = names.pop();
  return `${filiereLabel(filiere)}, ${names.length > 0 ? `${names.join(', ')} et ` : ''}${last}`;
}

export function getOnboarding(): OnboardingState {
  return state;
}

/** Reads the saved state from the device, once. Safe to call from every screen. */
export function loadOnboarding(): Promise<void> {
  loading ??= getJSON<unknown>(ONBOARDING_KEY).then((saved) => {
    const record = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<
      string,
      unknown
    >;
    const done = record.done === true;
    // Onboarded before matières existed: the saved course has a single "matiere", or nothing.
    const migrated = done && !hasMatieres(record.parcours);
    publish({
      done,
      parcours: readParcours(record.parcours),
      notice: migrated || record.notice === true,
      loaded: true,
    });
    // Saved in today's shape at once, with the notice still to show.
    if (migrated) void save();
  });
  return loading;
}

function save(): Promise<boolean> {
  return setJSON(ONBOARDING_KEY, {
    done: state.done,
    parcours: state.parcours,
    ...(state.notice && !noticeSeen ? { notice: true } : {}),
  });
}

/** The welcome is over (finished or skipped). It will not be shown again on this device. */
export async function completeOnboarding(parcours?: Parcours): Promise<boolean> {
  await loadOnboarding();
  publish({
    done: true,
    parcours: parcours ? readParcours(parcours) : state.parcours,
    notice: false,
    loaded: true,
  });
  return save();
}

/** Changes the course later, from Compte. Whoever does that no longer needs the notice. */
export async function setParcours(parcours: Parcours): Promise<boolean> {
  await loadOnboarding();
  publish({ ...state, parcours: readParcours(parcours), notice: false, loaded: true });
  return save();
}

/**
 * The notice is on screen. It stays for this visit, and is not shown again after it: "once".
 */
export async function noticeShown(): Promise<boolean> {
  await loadOnboarding();
  if (!state.notice || noticeSeen) return true;
  noticeSeen = true;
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
  noticeSeen = false;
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
