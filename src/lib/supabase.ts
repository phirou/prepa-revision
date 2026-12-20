// The one Supabase client of the app (accounts, progress sync, error reports).
// Only the public "anon" key is ever used here: what a user may read or write is decided by
// the row-level security policies in supabase/migrations, never by this code.
//
// Without the two EXPO_PUBLIC_ variables (tests, CI, forks) there is no client: the app runs
// fully local, the account UI is hidden and error reports wait in a local queue.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

// Static dot notation only: Expo inlines EXPO_PUBLIC_ variables at build time.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** True when the build was given a Supabase project. A constant: same on server and client. */
export const isSupabaseConfigured = url !== '' && anonKey !== '';

const isWeb = Platform.OS === 'web';

let client: SupabaseClient | null = null;

/** localStorage, or undefined where the browser refuses it (the client then keeps the session in memory). */
function webStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * The client, created on first use. Null when the keys are missing, and null while the web
 * pages are pre-rendered at build time (no browser, no session there).
 */
export function getSupabase(): SupabaseClient | null {
  if (client) return client;
  if (!isSupabaseConfigured) return null;
  if (isWeb && typeof window === 'undefined') return null;

  client = createClient(url, anonKey, {
    auth: {
      storage: isWeb ? webStorage() : AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      flowType: 'pkce',
      // Email links come back with ?code= in the URL. initAuth (src/lib/auth.ts) exchanges it
      // itself, to know when it fails and to clean the address bar.
      detectSessionInUrl: false,
    },
  });

  if (!isWeb) {
    // Native: the session is refreshed only while the app is in the foreground.
    const auth = client.auth;
    AppState.addEventListener('change', (status) => {
      if (status === 'active') void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    });
  }

  return client;
}
