-- "Beat my lineup" for everyone: a guest can make a challenge (no creator account), and many people can take one
-- link, each try its own row in challenge_attempts, ranked together on the challenge page.
-- Run BEFORE the deploy: the new code writes challenge_attempts and guest challenges (through /api/challenges).
-- Adds only; 2027-01-01-2 removes the browser's old writes after the deploy.
begin;

alter table public.challenges alter column creator_id drop not null;

create table if not exists public.challenge_attempts (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null,
  avatar text,
  roster jsonb not null,
  series jsonb not null,
  team_rating numeric not null,
  created_at timestamptz not null default now(),
  constraint challenge_attempts_name_length check (char_length(name) between 1 and 24)
);
create index if not exists challenge_attempts_challenge_id_idx on public.challenge_attempts (challenge_id, created_at);
create index if not exists challenge_attempts_user_id_idx on public.challenge_attempts (user_id) where user_id is not null;
create unique index if not exists challenge_attempts_challenge_id_user_id_idx
  on public.challenge_attempts (challenge_id, user_id) where user_id is not null;

alter table public.challenge_attempts enable row level security;
revoke all on public.challenge_attempts from anon, authenticated;
grant select on public.challenge_attempts to anon, authenticated;

drop policy if exists "Anyone can read challenge attempts" on public.challenge_attempts;
create policy "Anyone can read challenge attempts"
  on public.challenge_attempts for select
  using (true);

-- The one challenger each challenge had so far becomes its first attempt (once).
do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2027-01-01-challenge-attempts-backfill') then
    return;
  end if;
  insert into public.challenge_attempts (challenge_id, user_id, name, avatar, roster, series, team_rating, created_at)
  select c.id, c.challenger_id, left(coalesce(nullif(c.challenger_name, ''), 'Guest GM'), 24), c.challenger_avatar,
    c.challenger_roster,
    jsonb_build_object(
      'winner', c.challenger_series->>'winner',
      'userWins', (c.challenger_series->>'userWins')::integer,
      'cpuWins', (c.challenger_series->>'cpuWins')::integer
    ),
    c.challenger_team_rating, coalesce(c.completed_at, c.created_at)
  from public.challenges c
  where c.challenger_roster is not null and c.challenger_series is not null and c.challenger_team_rating is not null;
  insert into public.one_time_updates (id) values ('2027-01-01-challenge-attempts-backfill');
end $$;

commit;
