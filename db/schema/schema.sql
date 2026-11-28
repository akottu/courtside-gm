-- Courtside GM — database schema
--
-- Run this once against your Supabase project (SQL Editor, or
-- `supabase db execute --file db/schema/schema.sql`). It is written to be
-- re-runnable: every statement either uses IF NOT EXISTS or drops first.
--
-- Shape of the data: all game logic runs client-side, so the database only
-- ever stores the RESULT of a completed 7-game series. Rosters, the draft log
-- and the series log are denormalised into jsonb — a finished game is an
-- immutable historical record, and we want it to stay readable even if the
-- player pool in data/players.json later changes a rating or drops a player.

-- ---------------------------------------------------------------------------
-- profiles — one row per signed-in user, mirroring auth.users
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'GM',
  avatar_url text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- games — one row per completed game
-- ---------------------------------------------------------------------------

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,

  -- Category id as used by the client: 'hall-of-fame', '2010s-stars',
  -- 'all-decades', 'nba-75', 'modern-day'. Deliberately plain text rather
  -- than an enum so adding a category needs no migration.
  category text not null,

  -- How the series was played: 'cpu' today. 'pvp_async' and 'pvp_live' are
  -- reserved for head-to-head modes so they never mix into CPU records.
  mode text not null default 'cpu',

  -- The weekly challenge this run was played in, e.g. '2026-W45', or null
  -- for a normal game. Every try is kept; standings use each player's best.
  challenge_week text,

  -- Both rosters: a 5-element array, index 0 = PG ... index 4 = C, of
  -- { player_id, name, rating, position_assigned, bid_amount, effective_rating,
  --   team, number }. team/number drive the player silhouettes when a saved
  --   lineup is re-rendered, and are null on rows saved before they existed.
  -- effective_rating is rating minus the out-of-position penalty, i.e. what
  -- the player actually contributed in the simulation.
  user_roster jsonb not null,
  cpu_roster jsonb not null,

  -- Average effective rating across the five slots — the team strength the
  -- series was simulated from. Stored rather than recomputed so leaderboard
  -- and "best team ever" queries stay pure SQL.
  user_avg_rating numeric(5, 2) not null,
  cpu_avg_rating numeric(5, 2) not null,

  -- Series score written winner-first: '4-0', '4-1', '4-2' or '4-3'.
  -- user_won says which side that was.
  series_result text not null,
  user_won boolean not null,

  -- One entry per resolved draft round: bids, who won, ties/coin flips, and
  -- the free end-of-draft transfers once a roster filled up.
  draft_history jsonb not null default '[]'::jsonb,

  -- Game-by-game scores: { game, user_score, cpu_score, user_win, user_home_court }.
  series_log jsonb not null default '[]'::jsonb,

  -- The series recap shown on the results screen, and which kind it was:
  -- 'ai' when the Claude API wrote it, 'template' when the local generator
  -- did. Null source means a row written before recaps were distinguished.
  recap_text text,
  recap_source text,

  played_at timestamptz not null default now(),

  constraint games_mode_valid check (mode in ('cpu', 'pvp_async', 'pvp_live')),
  constraint games_series_result_format check (series_result ~ '^[0-9]+-[0-9]+$'),
  constraint games_recap_source_valid check (recap_source is null or recap_source in ('ai', 'template'))
);

-- Re-running this file against a database created before recap_source or
-- mode existed. Existing rows were all CPU games, so the default is correct.
alter table public.games add column if not exists recap_text text;
alter table public.games add column if not exists recap_source text;
alter table public.games add column if not exists mode text not null default 'cpu';
alter table public.games add column if not exists challenge_week text;
do $$
begin
  alter table public.games
    add constraint games_mode_valid
    check (mode in ('cpu', 'pvp_async', 'pvp_live'));
exception
  when duplicate_object then null;
end $$;
do $$
begin
  alter table public.games
    add constraint games_recap_source_valid
    check (recap_source is null or recap_source in ('ai', 'template'));
exception
  when duplicate_object then null;
end
$$;

-- Profile history: "my last 20 games, newest first".
create index if not exists games_user_played_at_idx
  on public.games (user_id, played_at desc);

-- Per-category record on the profile page.
create index if not exists games_challenge_week_idx
  on public.games (challenge_week, user_id)
  where challenge_week is not null;

create index if not exists games_mode_user_idx
  on public.games (mode, user_id);

create index if not exists games_user_category_idx
  on public.games (user_id, category);

-- ---------------------------------------------------------------------------
-- Row Level Security — a user can only ever see and write their own rows
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.games enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can read own games" on public.games;
create policy "Users can read own games"
  on public.games for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own games" on public.games;
create policy "Users can insert own games"
  on public.games for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own games" on public.games;
create policy "Users can delete own games"
  on public.games for delete
  using (auth.uid() = user_id);

-- No update policy: a completed game is an immutable record.

-- ---------------------------------------------------------------------------
-- Profile bootstrap — create a profile row whenever a user signs up
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'GM'
    ),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Public leaderboard — top players by win percentage
-- ---------------------------------------------------------------------------
--
-- RLS hides other users' games, so the leaderboard is exposed as a SECURITY
-- DEFINER function instead: it aggregates across every user's games but
-- returns only totals plus a display name and avatar — never another user's
-- individual games. Anyone may call it, signed in or not.

create or replace function public.get_leaderboard(
  p_min_games integer default 5,
  p_limit integer default 10
)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  games_played bigint,
  wins bigint,
  losses bigint,
  win_pct numeric,
  avg_team_rating numeric,
  net_wins bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select *
  from (
    select
      p.id as user_id,
      p.display_name,
      p.avatar_url,
      count(g.id) as games_played,
      count(*) filter (where g.user_won) as wins,
      count(*) filter (where not g.user_won) as losses,
      round(100.0 * count(*) filter (where g.user_won) / count(g.id), 1) as win_pct,
      round(avg(g.user_avg_rating), 1) as avg_team_rating,
      count(*) filter (where g.user_won) - count(*) filter (where not g.user_won) as net_wins
    from public.profiles p
      -- The board ranks CPU records only; head-to-head play will get its
      -- own rating rather than sharing this win percentage.
      join public.games g on g.user_id = p.id and g.mode = 'cpu'
    group by p.id, p.display_name, p.avatar_url
    having count(g.id) >= greatest(coalesce(p_min_games, 5), 1)
  ) s
  order by s.net_wins desc, s.win_pct desc, s.games_played desc, s.display_name asc
  limit least(greatest(coalesce(p_limit, 10), 1), 100);
$$;

revoke all on function public.get_leaderboard(integer, integer) from public;
grant execute on function public.get_leaderboard(integer, integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Weekly challenge standings — each player's best try that week
-- ---------------------------------------------------------------------------
-- Ranked by series margin (a 4-0 sweep is +4, a 3-4 loss is -1), then by team
-- rating, then by how few tries it took to reach that best run, then by who
-- got there first. The draft is identical for everyone, so equal lineups tie
-- exactly; solving it in fewer tries is what separates them. SECURITY DEFINER like get_leaderboard,
-- because RLS only lets a user read their own games.

-- Dropped first because the returned columns changed (cpu_rating added).
drop function if exists public.get_challenge_leaderboard(text, integer);
create function public.get_challenge_leaderboard(
  p_week text,
  p_limit integer default 50
)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  series_result text,
  user_won boolean,
  margin integer,
  team_rating numeric,
  cpu_rating numeric,
  attempts bigint,
  tries_to_best bigint,
  played_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with runs as (
    select
      g.user_id,
      g.series_result,
      g.user_won,
      (split_part(g.series_result, '-', 1)::integer - split_part(g.series_result, '-', 2)::integer)
        * case when g.user_won then 1 else -1 end as margin,
      g.user_avg_rating as team_rating,
      g.cpu_avg_rating as cpu_rating,
      g.played_at
    from public.games g
    where g.challenge_week = p_week
  ),
  best as (
    select distinct on (r.user_id) r.*
    from runs r
    order by r.user_id, r.margin desc, r.team_rating desc, r.played_at asc
  ),
  counts as (
    select
      b.user_id,
      count(*) as attempts,
      count(*) filter (where r.played_at <= b.played_at) as tries_to_best
    from best b
      join runs r on r.user_id = b.user_id
    group by b.user_id
  )
  select b.user_id, p.display_name, p.avatar_url, b.series_result, b.user_won,
         b.margin, b.team_rating, b.cpu_rating, c.attempts, c.tries_to_best, b.played_at
  from best b
    join counts c on c.user_id = b.user_id
    join public.profiles p on p.id = b.user_id
  order by b.margin desc, b.team_rating desc, c.tries_to_best asc, b.played_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

revoke all on function public.get_challenge_leaderboard(text, integer) from public;
grant execute on function public.get_challenge_leaderboard(text, integer) to anon, authenticated;

-- Refresh the API's schema cache so new columns are visible immediately.
notify pgrst, 'reload schema';
