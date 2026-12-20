// Optional account (email + password), on top of Supabase Auth.
// The app never needs it: with no Supabase keys the status is "disabled" and stays so.
// Only the email is ever sent, with the password: no name, no age, no profile.
import * as Linking from 'expo-linking';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { getSupabase, isSupabaseConfigured } from './supabase';

export type AuthState = {
  /** disabled: no Supabase keys in this build. loading: saved session not read yet. */
  status: 'disabled' | 'loading' | 'signedOut' | 'signedIn';
  userId: string | null;
  email: string | null;
};

const INITIAL: AuthState = {
  status: isSupabaseConfigured ? 'loading' : 'disabled',
  userId: null,
  email: null,
};
const SIGNED_OUT: AuthState = { status: 'signedOut', userId: null, email: null };

let state = INITIAL;
let unsubscribeFromSupabase: (() => void) | null = null;
const listeners = new Set<() => void>();

function publish(next: AuthState) {
  if (next.status === state.status && next.userId === state.userId && next.email === state.email)
    return;
  state = next;
  listeners.forEach((listener) => listener());
}

export function getAuth(): AuthState {
  return state;
}

/** Calls `listener` after every change of the signed-in user. Returns the unsubscribe function. */
export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Starts following the Supabase session. Call once when the app starts (safe to repeat).
 * On web this is also what consumes the code of a confirmation or password-reset link.
 */
export function initAuth() {
  if (unsubscribeFromSupabase) return;
  const supabase = getSupabase();
  if (!supabase) return;
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    publish(
      session
        ? { status: 'signedIn', userId: session.user.id, email: session.user.email ?? null }
        : SIGNED_OUT,
    );
  });
  unsubscribeFromSupabase = () => data.subscription.unsubscribe();
}

/** Back to the state of a fresh app start. For tests. */
export function resetAuthStore() {
  unsubscribeFromSupabase?.();
  unsubscribeFromSupabase = null;
  state = INITIAL;
}

/** The account state, live. */
export function useAuth(): AuthState {
  return useSyncExternalStore(subscribeAuth, getAuth, () => INITIAL);
}

// ------------------------------------------------------------------------------------------
// Links sent by email
// ------------------------------------------------------------------------------------------

/** Joins the site origin, its base path (app.json experiments.baseUrl) and a route. */
export function buildWebUrl(origin: string, basePath: string, path: string): string {
  return `${origin.replace(/\/+$/, '')}${basePath.replace(/\/+$/, '')}${path}`;
}

/**
 * Absolute URL of a screen of this very app, for the links in confirmation and reset emails.
 * Web: built from the page the user is on, so it is right in dev, preview and production.
 */
export function appUrl(path: string): string {
  if (Platform.OS === 'web') {
    return buildWebUrl(window.location.origin, process.env.EXPO_BASE_URL ?? '', path);
  }
  return Linking.createURL(path);
}

const subscribeToNothing = () => () => {};

function readLinkError(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const { search, hash } = window.location;
  const failed = /[?&#]error(_code)?=/.test(search) || /[?&#]error(_code)?=/.test(hash);
  return failed
    ? 'Ce lien n’est plus valide ou a déjà été utilisé. Demande-en un nouveau.'
    : null;
}

/** A message when the page was opened from an email link that Supabase refused, else null. */
export function useLinkError(): string | null {
  return useSyncExternalStore(subscribeToNothing, readLinkError, () => null);
}

// ------------------------------------------------------------------------------------------
// Messages and validation (French, shown as is)
// ------------------------------------------------------------------------------------------

export const MIN_PASSWORD_LENGTH = 8;

const NETWORK_MESSAGE = 'Pas de connexion. Vérifie ton réseau puis réessaie.';
const GENERIC_MESSAGE = 'Une erreur est survenue. Réessaie dans un instant.';
const UNAVAILABLE_MESSAGE = 'Les comptes ne sont pas disponibles dans cette version.';

type ErrorLike = { code?: unknown; name?: unknown; status?: unknown; message?: unknown };

/** True when a Supabase call failed because the network is down, not because it was refused. */
export function isNetworkError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { name, status, message } = error as ErrorLike;
  if (name === 'AuthRetryableFetchError' || status === 0) return true;
  return (
    typeof message === 'string' &&
    /failed to fetch|network request failed|networkerror|load failed|fetch failed/i.test(message)
  );
}

/** Turns any Supabase error into a sentence for the user. Never shows the raw error. */
export function authErrorMessage(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_MESSAGE;
  const code = typeof error === 'object' && error !== null ? (error as ErrorLike).code : null;
  switch (code) {
    case 'invalid_credentials':
      return 'E-mail ou mot de passe incorrect.';
    case 'email_not_confirmed':
      return 'Ton e-mail n’est pas encore confirmé. Ouvre le lien reçu par e-mail, puis reconnecte-toi.';
    case 'user_already_exists':
    case 'email_exists':
      return 'Un compte existe déjà avec cet e-mail. Connecte-toi.';
    case 'weak_password':
      return `Mot de passe trop simple. Utilise au moins ${MIN_PASSWORD_LENGTH} caractères.`;
    case 'same_password':
      return 'Choisis un mot de passe différent de l’ancien.';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Cette adresse e-mail n’est pas valide.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Trop de tentatives. Réessaie dans quelques minutes.';
    case 'signup_disabled':
    case 'email_provider_disabled':
      return 'La création de compte est fermée pour le moment.';
    case 'otp_expired':
    case 'flow_state_expired':
    case 'flow_state_not_found':
    case 'bad_code_verifier':
      return 'Ce lien n’est plus valide. Demande-en un nouveau.';
    case 'session_not_found':
    case 'session_expired':
    case 'user_not_found':
      return 'Ta session a expiré. Reconnecte-toi.';
    default:
      return GENERIC_MESSAGE;
  }
}

/** A problem with the email, or null if it looks like one. Supabase does the real check. */
export function validateEmail(email: string): string | null {
  return /^\S+@\S+\.\S+$/.test(email.trim()) ? null : 'Entre une adresse e-mail valide.';
}

export function validatePassword(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH)
    return `Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères.`;
  if (password !== confirm) return 'Les deux mots de passe ne sont pas identiques.';
  return null;
}

/** The first problem of the sign-up form, or null. `accepted` is checked, never stored. */
export function validateSignUp(form: {
  email: string;
  password: string;
  confirm: string;
  accepted: boolean;
}): string | null {
  return (
    validateEmail(form.email) ??
    validatePassword(form.password, form.confirm) ??
    (form.accepted ? null : 'Coche la case pour continuer.')
  );
}

// ------------------------------------------------------------------------------------------
// Actions. They never throw: the result says whether it worked, with a message if not.
// ------------------------------------------------------------------------------------------

export type ActionResult = { ok: true } | { ok: false; message: string };

async function attempt(
  run: (supabase: NonNullable<ReturnType<typeof getSupabase>>) => Promise<unknown>,
): Promise<ActionResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: UNAVAILABLE_MESSAGE };
  try {
    const error = await run(supabase);
    return error ? { ok: false, message: authErrorMessage(error) } : { ok: true };
  } catch (error) {
    return { ok: false, message: authErrorMessage(error) };
  }
}

/** Creates the account. `needsConfirmation`: the user must open the link sent by email. */
export async function signUp(
  email: string,
  password: string,
): Promise<ActionResult & { needsConfirmation?: boolean }> {
  let needsConfirmation = false;
  const result = await attempt(async (supabase) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: appUrl('/compte') },
    });
    needsConfirmation = !error && data.session === null;
    return error;
  });
  return result.ok ? { ok: true, needsConfirmation } : result;
}

export function signIn(email: string, password: string): Promise<ActionResult> {
  return attempt(async (supabase) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error;
  });
}

/** Sends the "forgot password" email. Succeeds whether or not the account exists. */
export function requestPasswordReset(email: string): Promise<ActionResult> {
  return attempt(async (supabase) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: appUrl('/nouveau-mot-de-passe'),
    });
    return error;
  });
}

/** Sets a new password for the signed-in user (after opening the reset link). */
export function updatePassword(password: string): Promise<ActionResult> {
  return attempt(async (supabase) => {
    const { error } = await supabase.auth.updateUser({ password });
    return error;
  });
}

/** Signs out. Always ends signed out on this device, even offline. */
export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  try {
    const { error } = await supabase.auth.signOut();
    if (!error) return;
  } catch {
    // Fall through: the server could not be told, forget the session on this device anyway.
  }
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    publish(SIGNED_OUT);
  }
}

/**
 * Deletes the account on the server (the `delete_my_account` function: the row in auth.users,
 * and with it the synced progress), then forgets the session on this device.
 */
export function deleteAccount(): Promise<ActionResult> {
  return attempt(async (supabase) => {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return error;
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      publish(SIGNED_OUT);
    }
    return null;
  });
}
