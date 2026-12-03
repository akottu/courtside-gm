-- 03 Ratings: each player's rating per game mode, and each CPU level's
-- rating per mode. Written only by the server, through the bump functions,
-- so two games finishing at once can't overwrite each other.
-- Starting CPU ratings: db/seed/cpu-ratings.sql.

create table if not exists public.ratings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  format text not null,                -- the game mode id, e.g. 'standard', 'blacktop'
  rating integer not null default 1000,
  wins integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, format)
);
create index if not exists ratings_format_rating_idx on public.ratings (format, rating desc);

alter table public.ratings enable row level security;
revoke all on public.ratings from anon, authenticated;
grant select on public.ratings to anon, authenticated;
drop policy if exists "Ratings are public" on public.ratings;
create policy "Ratings are public"
  on public.ratings for select
  using (true);

create table if not exists public.cpu_ratings (
  mode text not null,
  tier text not null,                  -- 'rookie' … 'legend' (src/domain/cpu/cpu.ts CPU_TIER_IDS)
  rating integer not null,
  wins integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (mode, tier)
);

alter table public.cpu_ratings enable row level security;
revoke all on public.cpu_ratings from anon, authenticated;
grant select on public.cpu_ratings to anon, authenticated;
drop policy if exists "CPU ratings are public" on public.cpu_ratings;
create policy "CPU ratings are public"
  on public.cpu_ratings for select
  using (true);

-- Add p_change to a player's rating in one statement. Returns the new rating.
create or replace function public.bump_rating(p_user uuid, p_format text, p_change integer, p_won boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_rating integer;
begin
  insert into public.ratings (user_id, format, rating, wins, losses, updated_at)
  values (p_user, p_format, 1000 + p_change, case when p_won then 1 else 0 end, case when p_won then 0 else 1 end, now())
  on conflict (user_id, format) do update
    set rating = public.ratings.rating + p_change,
        wins = public.ratings.wins + case when p_won then 1 else 0 end,
        losses = public.ratings.losses + case when p_won then 0 else 1 end,
        updated_at = now()
  returning rating into next_rating;
  return next_rating;
end
$$;
revoke all on function public.bump_rating(uuid, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.bump_rating(uuid, text, integer, boolean) to service_role;

-- The same for a CPU level.
create or replace function public.bump_cpu_rating(p_mode text, p_tier text, p_change integer, p_won boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_rating integer;
begin
  update public.cpu_ratings
    set rating = rating + p_change,
        wins = wins + case when p_won then 1 else 0 end,
        losses = losses + case when p_won then 0 else 1 end,
        updated_at = now()
    where mode = p_mode and tier = p_tier
  returning rating into next_rating;
  return next_rating;
end
$$;
revoke all on function public.bump_cpu_rating(text, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.bump_cpu_rating(text, text, integer, boolean) to service_role;

-- Perfect Team puzzles (src/domain/modes/perfectPuzzles.ts): each puzzle's
-- rating, and each player's rated attempts (one per puzzle: the first try).
-- The player's own puzzle rating is a `ratings` row with format 'perfect-team'.
-- Server only (RLS on, no policies, no grants); written through
-- record_puzzle_attempt() so an attempt and both ratings change together.
create table if not exists public.puzzle_ratings (
  puzzle_id text primary key,          -- 'd~2026-12-03' (a day's puzzle) or '<pool>~<n>'
  rating integer not null,
  plays integer not null default 0,
  wins integer not null default 0,     -- the solvers' results: a win is a solve
  draws integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists puzzle_ratings_rating_idx on public.puzzle_ratings (rating);
alter table public.puzzle_ratings enable row level security;
revoke all on public.puzzle_ratings from anon, authenticated;

create table if not exists public.puzzle_attempts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  puzzle_id text not null,
  picks integer[] not null,            -- the five player ids
  score real not null,
  result real not null,                -- 1 win, 0.5 draw, 0 loss
  rating_before integer not null,
  rating_change integer not null,
  puzzle_rating_before integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, puzzle_id)     -- also the index for the profiles FK
);
alter table public.puzzle_attempts enable row level security;
revoke all on public.puzzle_attempts from anon, authenticated;

-- A rated attempt: records it, moves the player's 'perfect-team' rating and
-- the puzzle's. Returns false, changing nothing, if this player already has
-- a rated attempt at this puzzle. p_puzzle_start is the puzzle's rating if it
-- has no row yet.
create or replace function public.record_puzzle_attempt(
  p_user uuid,
  p_puzzle text,
  p_picks integer[],
  p_score real,
  p_result real,
  p_rating_before integer,
  p_change integer,
  p_puzzle_start integer,
  p_puzzle_before integer,
  p_puzzle_change integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.puzzle_attempts
    (user_id, puzzle_id, picks, score, result, rating_before, rating_change, puzzle_rating_before)
  values (p_user, p_puzzle, p_picks, p_score, p_result, p_rating_before, p_change, p_puzzle_before)
  on conflict (user_id, puzzle_id) do nothing;
  if not found then
    return false;
  end if;

  insert into public.ratings (user_id, format, rating, wins, losses, updated_at)
  values (p_user, 'perfect-team', 1000 + p_change,
          case when p_result = 1 then 1 else 0 end, case when p_result = 0 then 1 else 0 end, now())
  on conflict (user_id, format) do update
    set rating = public.ratings.rating + p_change,
        wins = public.ratings.wins + case when p_result = 1 then 1 else 0 end,
        losses = public.ratings.losses + case when p_result = 0 then 1 else 0 end,
        updated_at = now();

  insert into public.puzzle_ratings (puzzle_id, rating, plays, wins, draws, losses, updated_at)
  values (p_puzzle, p_puzzle_start + p_puzzle_change, 1,
          case when p_result = 1 then 1 else 0 end, case when p_result = 0.5 then 1 else 0 end,
          case when p_result = 0 then 1 else 0 end, now())
  on conflict (puzzle_id) do update
    set rating = public.puzzle_ratings.rating + p_puzzle_change,
        plays = public.puzzle_ratings.plays + 1,
        wins = public.puzzle_ratings.wins + case when p_result = 1 then 1 else 0 end,
        draws = public.puzzle_ratings.draws + case when p_result = 0.5 then 1 else 0 end,
        losses = public.puzzle_ratings.losses + case when p_result = 0 then 1 else 0 end,
        updated_at = now();
  return true;
end
$$;
revoke all on function public.record_puzzle_attempt(uuid, text, integer[], real, real, integer, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.record_puzzle_attempt(uuid, text, integer[], real, real, integer, integer, integer, integer, integer)
  to service_role;

-- Higher or Lower runs (src/domain/modes/higherLower.ts): each finished run's
-- streak, for the best-streak board. A day's run (`daily`) counts once per
-- player, the first; endless runs all count. Written by the server
-- (/api/higher-lower), which replays the guesses; read by everyone (the board).
create table if not exists public.higher_lower_runs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  daily boolean not null,
  day text not null,                   -- Eastern day the run finished, e.g. '2026-12-03'
  seed text not null,
  streak integer not null check (streak >= 0),
  created_at timestamptz not null default now()
);
create index if not exists higher_lower_runs_user_id_idx on public.higher_lower_runs (user_id);
create index if not exists higher_lower_runs_streak_idx on public.higher_lower_runs (streak desc);
create unique index if not exists higher_lower_runs_daily_idx on public.higher_lower_runs (user_id, day) where daily;
alter table public.higher_lower_runs enable row level security;
revoke all on public.higher_lower_runs from anon, authenticated;
grant select on public.higher_lower_runs to anon, authenticated;
drop policy if exists "Higher or Lower runs are public" on public.higher_lower_runs;
create policy "Higher or Lower runs are public"
  on public.higher_lower_runs for select
  using (true);
