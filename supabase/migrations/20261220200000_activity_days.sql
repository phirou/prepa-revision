-- Activity log: one row per (user, day) = how many answers that user gave that day, and how
-- many were right. XP, level, streak and badges are all computed from it in the app
-- (src/lib/progress.ts): nothing derived is stored here.
--
-- Same access model as the first migration: anon key only, explicit grants + row-level
-- security. The project does not grant privileges on new tables by default.

create table public.activity_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The day on the user's device calendar (local date), not a UTC day.
  day date not null,
  answers integer not null check (answers >= 0),
  correct integer not null check (correct >= 0 and correct <= answers),
  -- Set by the device. Informative: the merge rule is "larger counts win", not "latest wins".
  updated_at timestamptz not null,
  primary key (user_id, day)
);

alter table public.activity_days enable row level security;

create policy "activity_days: select own rows" on public.activity_days
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "activity_days: insert own rows" on public.activity_days
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "activity_days: update own rows" on public.activity_days
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "activity_days: delete own rows" on public.activity_days
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Explicit and minimal. Nothing for anon.
revoke all on table public.activity_days from public, anon, authenticated;
grant select, insert, update, delete on table public.activity_days to authenticated;

-- Account deletion: delete_my_account() deletes the auth.users row; these rows go with it
-- (on delete cascade). Nothing to change in that function.
