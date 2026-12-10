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

-- When each player first opened a day's puzzle (start_puzzle, from the
-- puzzle's page), so the day boards can break ties by how long a try took:
-- from opening the puzzle to the try being saved. One row per player per
-- day's puzzle, the first opening. Server only: written by start_puzzle, read
-- by the boards through puzzle_seconds.
create table if not exists public.puzzle_starts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  puzzle_id text not null,             -- '<format>:<Eastern day>', e.g. 'perfect-team:2026-12-09'
  started_at timestamptz not null default now(),
  primary key (user_id, puzzle_id)     -- also the index for the profiles FK
);
alter table public.puzzle_starts enable row level security;
revoke all on public.puzzle_starts from anon, authenticated;

-- The caller opened today's puzzle of p_format (Eastern day, the database's
-- clock): keeps the first opening, ignores later ones. Returns the first
-- opening, which the page's clock counts from (the day board's time is from it).
drop function if exists public.start_puzzle(text);
create function public.start_puzzle(p_format text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text;
  v_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if p_format is null or p_format not in ('perfect-team', 'higher-lower', 'beat-the-number', 'rescue-job') then
    raise exception 'Not a daily puzzle: %', p_format using errcode = '22023';
  end if;
  v_id := p_format || ':' || to_char(now() at time zone 'America/New_York', 'YYYY-MM-DD');
  insert into public.puzzle_starts (user_id, puzzle_id)
  values (auth.uid(), v_id)
  on conflict do nothing;
  select s.started_at into v_at from public.puzzle_starts s where s.user_id = auth.uid() and s.puzzle_id = v_id;
  return v_at;
end;
$$;
revoke all on function public.start_puzzle(text) from public, anon, authenticated;
grant execute on function public.start_puzzle(text) to authenticated;

-- How many seconds a try took: from the player's first opening of the puzzle
-- to p_done. Null with no opening on record, or one after p_done (opened only
-- after the try was saved). Used by the day boards only.
create or replace function public.puzzle_seconds(p_user uuid, p_puzzle text, p_done timestamptz)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select floor(extract(epoch from p_done - s.started_at))::integer
  from public.puzzle_starts s
  where s.user_id = p_user and s.puzzle_id = p_puzzle and s.started_at <= p_done;
$$;
revoke all on function public.puzzle_seconds(uuid, text, timestamptz) from public, anon, authenticated;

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

-- A rated try at another daily puzzle (src/domain/modes/dailyRatings.ts:
-- Power Golf, Starting Five Grid, Connections, Higher or Lower), the same
-- way as record_puzzle_attempt but moving the player's rating in p_format.
-- Puzzle ids are '<format>:<day>'. False, changing nothing, if this player
-- already has a rated try at this puzzle.
create or replace function public.record_rated_puzzle(
  p_format text,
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
  values (p_user, p_format, 1000 + p_change,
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
revoke all on function public.record_rated_puzzle(text, uuid, text, integer[], real, real, integer, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.record_rated_puzzle(text, uuid, text, integer[], real, real, integer, integer, integer, integer, integer)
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

-- Power Golf (src/domain/modes/beatTheNumber.ts): each player's one try at
-- a day's puzzle. Written by the server (/api/beat-the-number), which replays
-- the picks against the day's puzzle; read by everyone through
-- get_beat_number_board. Practice puzzles aren't kept.
create table if not exists public.beat_number_results (
  day text not null,                   -- the puzzle's Eastern day, e.g. '2026-12-03'
  user_id uuid not null references public.profiles (id) on delete cascade,
  picks integer[] not null,
  cost integer not null check (cost > 0),
  won boolean not null,
  series_result text not null,         -- winner first, e.g. '4-2'
  par integer not null,
  created_at timestamptz not null default now(),
  primary key (day, user_id)
);
create index if not exists beat_number_results_user_id_idx on public.beat_number_results (user_id);
alter table public.beat_number_results enable row level security;
revoke all on public.beat_number_results from anon, authenticated;

-- A day's board: winners by what they spent (least first), then by how long
-- the try took (puzzle_starts; a try with no start time after those that have
-- one), then who was first; then the series that were lost, the same way.
drop function if exists public.get_beat_number_board(text, integer);
create or replace function public.get_beat_number_board(p_day text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, cost integer, won boolean, series_result text, par integer,
  seconds integer, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.user_id, p.display_name, p.avatar_url, r.cost, r.won, r.series_result, r.par,
    public.puzzle_seconds(r.user_id, 'beat-the-number:' || p_day, r.created_at), r.created_at
  from public.beat_number_results r join public.profiles p on p.id = r.user_id
  where r.day = p_day
  order by r.won desc, r.cost asc, 8 asc nulls last, r.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_beat_number_board(text, integer) from public, anon, authenticated;
grant execute on function public.get_beat_number_board(text, integer) to anon, authenticated;

-- Rescue Job (src/domain/modes/rescueJob.ts): each player's one try at a day's
-- rescue (a draft taken over halfway). Written by the server (/api/rescue-job),
-- which replays the bids against the day's draft; read by everyone through
-- get_rescue_job_board. Practice rescues aren't kept.
create table if not exists public.rescue_job_results (
  day text not null,                   -- the rescue's Eastern day, e.g. '2026-12-03'
  user_id uuid not null references public.profiles (id) on delete cascade,
  moves integer[] not null,            -- each bid in dollars, -1 for a pass
  won boolean not null,
  series_result text not null,         -- winner first, e.g. '4-2'
  team_score real not null,            -- the finished team's score, chemistry in
  cpu_score real not null,
  created_at timestamptz not null default now(),
  primary key (day, user_id)
);
create index if not exists rescue_job_results_user_id_idx on public.rescue_job_results (user_id);
alter table public.rescue_job_results enable row level security;
revoke all on public.rescue_job_results from anon, authenticated;

-- A day's board: the rescues that won, best team first; then the ones that
-- sank, best team first; ties by how long the try took (puzzle_starts; no start
-- time goes after those with one), then who was first.
drop function if exists public.get_rescue_job_board(text, integer);
create or replace function public.get_rescue_job_board(p_day text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, won boolean, series_result text, team_score real,
  seconds integer, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.user_id, p.display_name, p.avatar_url, r.won, r.series_result, r.team_score,
    public.puzzle_seconds(r.user_id, 'rescue-job:' || p_day, r.created_at), r.created_at
  from public.rescue_job_results r join public.profiles p on p.id = r.user_id
  where r.day = p_day
  order by r.won desc, r.team_score desc, 7 asc nulls last, r.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_rescue_job_board(text, integer) from public, anon, authenticated;
grant execute on function public.get_rescue_job_board(text, integer) to anon, authenticated;

-- Higher or Lower's day board: each player's day's run (the first), longest
-- streak first, ties by how long the run took, then who was first.
create or replace function public.get_higher_lower_board(p_day text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, streak integer, seconds integer, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.user_id, p.display_name, p.avatar_url, r.streak,
    public.puzzle_seconds(r.user_id, 'higher-lower:' || p_day, r.created_at), r.created_at
  from public.higher_lower_runs r join public.profiles p on p.id = r.user_id
  where r.daily and r.day = p_day
  order by r.streak desc, 5 asc nulls last, r.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_higher_lower_board(text, integer) from public, anon, authenticated;
grant execute on function public.get_higher_lower_board(text, integer) to anon, authenticated;

-- Perfect Team's day board: each player's rated first try at the day's puzzle
-- ('d~<day>' in puzzle_attempts), best team score first, ties by how long the
-- try took, then who was first. Practice and pool puzzles aren't on it.
create or replace function public.get_perfect_team_board(p_day text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, score real, result real, seconds integer, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.user_id, p.display_name, p.avatar_url, a.score, a.result,
    public.puzzle_seconds(a.user_id, 'perfect-team:' || p_day, a.created_at), a.created_at
  from public.puzzle_attempts a join public.profiles p on p.id = a.user_id
  where a.puzzle_id = 'd~' || p_day
  order by a.score desc, 6 asc nulls last, a.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_perfect_team_board(text, integer) from public, anon, authenticated;
grant execute on function public.get_perfect_team_board(text, integer) to anon, authenticated;

-- The caller's own tries at a day's four puzzles, so every device they sign in
-- on knows what they've played (the home page's "done today", Higher or
-- Lower's day run) and can reopen its recap: one row a puzzle played, with
-- what its result shows and the picks or moves that replay it.
create or replace function public.get_my_puzzle_day(p_day text)
returns table (format text, result jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select 'perfect-team', jsonb_build_object('score', a.score, 'result', a.result, 'picks', a.picks)
  from public.puzzle_attempts a
  where a.user_id = auth.uid() and a.puzzle_id = 'd~' || p_day
  union all
  select 'higher-lower', jsonb_build_object('streak', r.streak)
  from public.higher_lower_runs r
  where r.user_id = auth.uid() and r.daily and r.day = p_day
  union all
  select 'beat-the-number', jsonb_build_object('won', b.won, 'cost', b.cost, 'par', b.par, 'series_result', b.series_result, 'picks', b.picks)
  from public.beat_number_results b
  where b.user_id = auth.uid() and b.day = p_day
  union all
  select 'rescue-job', jsonb_build_object('won', j.won, 'series_result', j.series_result, 'team_score', j.team_score, 'moves', j.moves)
  from public.rescue_job_results j
  where j.user_id = auth.uid() and j.day = p_day;
$$;
revoke all on function public.get_my_puzzle_day(text) from public, anon, authenticated;
grant execute on function public.get_my_puzzle_day(text) to authenticated;
