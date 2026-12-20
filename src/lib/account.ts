// What leaving an account means on this device: the session ends AND the local progress is
// erased, because phones and computers are often shared (family, school).
import { deleteAccount, signOut, type ActionResult } from './auth';
import { clearReviews } from './reviewStore';

/** Erases the progress stored on this device. */
export async function clearLocalProgress(): Promise<void> {
  await clearReviews();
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
