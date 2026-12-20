// The moments when queued work (progress sync, error reports) is worth retrying: the app
// comes back to the foreground, or the browser says the network is back.
// No timers, no polling: nothing runs while the app sits idle.
import { AppState, Platform } from 'react-native';

/** Calls `listener` on each of those moments. Returns the unsubscribe function. */
export function subscribeWake(listener: () => void): () => void {
  const appState = AppState.addEventListener('change', (status) => {
    if (status === 'active') listener();
  });
  const canListenOnline =
    Platform.OS === 'web' && typeof window !== 'undefined' && 'addEventListener' in window;
  if (canListenOnline) window.addEventListener('online', listener);

  return () => {
    appState.remove();
    if (canListenOnline) window.removeEventListener('online', listener);
  };
}
