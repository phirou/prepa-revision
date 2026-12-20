// What leaving an account means on this device: the session ends AND the local progress is
// erased, because phones and computers are often shared (family, school).
import { clearActivity } from './activityStore';
import { deleteAccount, signOut, type ActionResult } from './auth';
import { clearReviews } from './reviewStore';
import { clearSyncState, flushPending, getSyncStatus } from './sync';

/** How long a sign-out waits for the last upload before asking the user what to do. */
const FLUSH_TIMEOUT_MS = 8000;

/** Erases the progress stored on this device, and what was waiting to be uploaded. */
export async function clearLocalProgress(): Promise<void> {
  await clearReviews();
  // XP and streak belong to the account too: they come back at the next sign-in.
  await clearActivity();
  await clearSyncState();
}

/**
 * First step of a sign-out: tries to upload what is pending. Resolves to the number of answers
 * that could not be uploaded (0 = nothing will be lost). Never hangs on a bad network.
 */
export async function flushBeforeSignOut(): Promise<number> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const gaveUp = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), FLUSH_TIMEOUT_MS);
  });
  const left = await Promise.race([flushPending(), gaveUp]);
  clearTimeout(timer);
  return left ?? getSyncStatus().pending;
}

export async function signOutAndClear(): Promise<void> {
  await signOut();
  await clearLocalProgress();
}

/** Deletes the account for good. Local progress is erased only if the deletion worked. */
export async function deleteAccountAndClear(): Promise<ActionResult> {
  const result = await deleteAccount();
  if (result.ok) await clearLocalProgress();
  return result;
}
