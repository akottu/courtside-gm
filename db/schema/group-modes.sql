-- ===========================================================================
-- Courtside GM — group modes: Playoff Run and Gauntlet, 2–8 GMs, rated
-- Idempotent: safe to run more than once. Run in the Supabase SQL Editor.
--
-- * group_matches.mode: 'playoff-run' (every group so far) or 'gauntlet'.
-- * group_matches.gauntlet: a Gauntlet's seven rounds and everyone's runs.
-- * Groups can now be 2 to 8 GMs.
-- * A Gauntlet GM's open round (group_gauntlet_runs) and finished rounds
--   (group_gauntlet_rounds) are server-only, so nobody can read a round's
--   pool order or anyone else's team before they've played it.
-- * Group ratings are now kept as 'playoff-run' and 'gauntlet'. The old
--   'group' ratings (which counted games against CPU seats) are left in
--   place but no longer shown or updated.
-- ===========================================================================

alter table public.group_matches add column if not exists mode text not null default 'playoff-run';
alter table public.group_matches add column if not exists gauntlet jsonb;

do $$ begin
  alter table public.group_matches drop constraint if exists group_matches_mode_valid;
  alter table public.group_matches add constraint group_matches_mode_valid check (mode in ('playoff-run', 'gauntlet'));
  alter table public.group_matches drop constraint if exists group_matches_size_valid;
  alter table public.group_matches add constraint group_matches_size_valid check (size between 2 and 8);
end $$;

create table if not exists public.group_gauntlet_runs (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id text not null,
  round integer not null,
  draft jsonb,
  version integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

create table if not exists public.group_gauntlet_rounds (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id text not null,
  round integer not null,
  draft jsonb not null,
  series jsonb not null,
  created_at timestamptz not null default now(),
  primary key (match_id, user_id, round)
);

-- No policies at all: server only.
alter table public.group_gauntlet_runs enable row level security;
alter table public.group_gauntlet_rounds enable row level security;

notify pgrst, 'reload schema';
