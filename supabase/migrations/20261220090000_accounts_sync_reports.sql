-- Optional accounts: synced revision progress, error reports, account deletion.
--
-- Access model: the app only ever uses the public "anon" key. Everything a client may do is
-- decided here, by explicit grants + row-level security (RLS). Nothing else is exposed.
-- Question content stays bundled in the app: question_id is its string id, with no foreign key.

-- ---------------------------------------------------------------------------------------------
-- reviews: one row per (user, question) = that user's Leitner state for the question.
-- ---------------------------------------------------------------------------------------------
create table public.reviews (
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id text not null,
  box smallint not null check (box between 1 and 5),
  due_at timestamptz not null,
  -- true = "juste", false = "à revoir"
  last_result boolean not null,
  seen_count integer not null check (seen_count >= 0),
  -- Set by the device at the time of the answer. Sync rule: the latest updated_at wins.
  updated_at timestamptz not null,
  primary key (user_id, question_id)
);

alter table public.reviews enable row level security;

create policy "reviews: select own rows" on public.reviews
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "reviews: insert own rows" on public.reviews
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "reviews: update own rows" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "reviews: delete own rows" on public.reviews
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- reports: "Signaler une erreur" on a question. Write-only for users: moderation happens in
-- the Supabase dashboard, so there is deliberately no select / update / delete policy.
-- ---------------------------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  question_id text not null,
  -- Null for a report sent without an account. Kept (as null) when the account is deleted.
  user_id uuid references auth.users (id) on delete set null,
  type text not null check (type in ('enonce', 'reponse', 'explication', 'autre')),
  description text check (char_length(description) <= 500),
  status text not null default 'nouveau'
    check (status in ('nouveau', 'en_cours', 'corrige', 'rejete')),
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

create policy "reports: anyone can file a new report" on public.reports
  for insert to anon, authenticated
  with check (
    (user_id is null or user_id = (select auth.uid()))
    and status = 'nouveau'
  );

-- ---------------------------------------------------------------------------------------------
-- Grants. Explicit and minimal: revoke first, so the result is the same whether or not the
-- project grants privileges on new tables by default.
-- ---------------------------------------------------------------------------------------------
revoke all on table public.reviews from public, anon, authenticated;
revoke all on table public.reports from public, anon, authenticated;

grant select, insert, update, delete on table public.reviews to authenticated;
grant insert on table public.reports to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- delete_my_account: GDPR right to erasure. Deletes the caller's own auth.users row; their
-- reviews go with it (on delete cascade) and their reports are kept anonymised (set null).
-- security definer: runs with the owner's rights, because users cannot touch auth.users.
-- It can only ever delete the caller: the id comes from the verified session, not an argument.
-- ---------------------------------------------------------------------------------------------
create function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke execute on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;
