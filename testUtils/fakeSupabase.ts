// An in-memory stand-in for the Supabase client, for tests: no network, same call shapes as
// the parts of supabase-js the app uses. `state.online = false` makes every call fail the way
// a dropped connection does.
import type { RemoteActivityDay, RemoteReview } from '../src/lib/syncCore';

type Session = { user: { id: string; email: string } };
type AuthListener = (event: string, session: Session | null) => void;
type ReviewRow = RemoteReview & { user_id: string };
type ActivityRow = RemoteActivityDay & { user_id: string };

const NETWORK_ERROR = { message: 'TypeError: Failed to fetch', code: '' };
const AUTH_NETWORK_ERROR = { name: 'AuthRetryableFetchError', status: 0, message: 'fetch' };

export function createFakeSupabase() {
  const state = {
    online: true,
    session: null as Session | null,
    reviews: [] as ReviewRow[],
    activityDays: [] as ActivityRow[],
    reports: [] as Record<string, unknown>[],
    /** Number of upsert calls that reached the "server". */
    upserts: 0,
    rpcCalls: [] as string[],
    /** Error returned by the next signInWithPassword / signUp, if any. */
    authError: null as null | { code: string },
  };
  const listeners = new Set<AuthListener>();

  function setSession(session: Session | null, event: string) {
    state.session = session;
    listeners.forEach((listener) => listener(event, session));
  }

  const auth = {
    onAuthStateChange(listener: AuthListener) {
      listeners.add(listener);
      void Promise.resolve().then(() => listener('INITIAL_SESSION', state.session));
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    },
    signUp: jest.fn(async (_credentials: unknown) => {
      if (!state.online) return { data: { session: null, user: null }, error: AUTH_NETWORK_ERROR };
      return { data: { session: null, user: null }, error: state.authError };
    }),
    signInWithPassword: jest.fn(async ({ email }: { email: string; password: string }) => {
      if (!state.online) return { data: {}, error: AUTH_NETWORK_ERROR };
      if (state.authError) return { data: {}, error: state.authError };
      setSession({ user: { id: `id-of-${email}`, email } }, 'SIGNED_IN');
      return { data: {}, error: null };
    }),
    resetPasswordForEmail: jest.fn(async (_email: string, _options: unknown) => ({
      data: {},
      error: state.online ? null : AUTH_NETWORK_ERROR,
    })),
    /** The code `valid-code` signs in `linked-user`; any other code is refused. */
    exchangeCodeForSession: jest.fn(async (code: string) => {
      if (!state.online) return { data: { session: null }, error: AUTH_NETWORK_ERROR };
      if (code !== 'valid-code') {
        return { data: { session: null }, error: { code: 'bad_code_verifier', status: 400 } };
      }
      setSession({ user: { id: 'linked-user', email: 'linked@example.test' } }, 'SIGNED_IN');
      return { data: { session: state.session }, error: null };
    }),
    updateUser: jest.fn(async (_attributes: unknown) => ({
      data: {},
      error: state.online ? null : AUTH_NETWORK_ERROR,
    })),
    signOut: jest.fn(async (options?: { scope?: string }) => {
      if (!state.online && options?.scope !== 'local') return { error: AUTH_NETWORK_ERROR };
      setSession(null, 'SIGNED_OUT');
      return { error: null };
    }),
  };

  function from(table: string) {
    if (table === 'reviews') {
      return {
        select: (_columns: string) => ({
          order: (_column: string) => ({
            range: async (start: number, end: number) => {
              if (!state.online) return { data: null, error: NETWORK_ERROR };
              // Row-level security: a user only ever sees their own rows.
              const mine = state.reviews
                .filter((row) => row.user_id === state.session?.user.id)
                .sort((a, b) => a.question_id.localeCompare(b.question_id));
              return { data: mine.slice(start, end + 1), error: null };
            },
          }),
        }),
        upsert: async (rows: ReviewRow[], _options: unknown) => {
          if (!state.online) return { error: NETWORK_ERROR };
          state.upserts += 1;
          for (const row of rows) {
            state.reviews = state.reviews.filter(
              (existing) =>
                existing.user_id !== row.user_id || existing.question_id !== row.question_id,
            );
            state.reviews.push(row);
          }
          return { error: null };
        },
      };
    }
    if (table === 'activity_days') {
      return {
        select: (_columns: string) => ({
          order: (_column: string) => ({
            range: async (start: number, end: number) => {
              if (!state.online) return { data: null, error: NETWORK_ERROR };
              const mine = state.activityDays
                .filter((row) => row.user_id === state.session?.user.id)
                .sort((a, b) => a.day.localeCompare(b.day));
              return { data: mine.slice(start, end + 1), error: null };
            },
          }),
        }),
        upsert: async (rows: ActivityRow[], _options: unknown) => {
          if (!state.online) return { error: NETWORK_ERROR };
          for (const row of rows) {
            state.activityDays = state.activityDays.filter(
              (existing) => existing.user_id !== row.user_id || existing.day !== row.day,
            );
            state.activityDays.push(row);
          }
          return { error: null };
        },
      };
    }
    return {
      insert: async (row: Record<string, unknown>) => {
        if (!state.online) return { error: NETWORK_ERROR };
        if (state.reports.some((existing) => existing.id === row.id)) {
          return { error: { code: '23505', message: 'duplicate key' } };
        }
        state.reports.push(row);
        return { error: null };
      },
    };
  }

  async function rpc(name: string) {
    if (!state.online) return { error: NETWORK_ERROR };
    state.rpcCalls.push(name);
    if (name === 'delete_my_account') {
      // on delete cascade
      state.reviews = state.reviews.filter((row) => row.user_id !== state.session?.user.id);
      state.activityDays = state.activityDays.filter(
        (row) => row.user_id !== state.session?.user.id,
      );
    }
    return { error: null };
  }

  return {
    client: { auth, from, rpc },
    state,
    /** Signs a user in, as a successful sign-in or an opened confirmation link would. */
    signIn(id: string, email = `${id}@example.test`) {
      setSession({ user: { id, email } }, 'SIGNED_IN');
    },
  };
}

export type FakeSupabase = ReturnType<typeof createFakeSupabase>;
