// Tests never talk to a real Supabase project, even when the developer's shell has the keys.
// Tests that need a client mock src/lib/supabase with testUtils/fakeSupabase.
delete process.env.EXPO_PUBLIC_SUPABASE_URL;
delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
