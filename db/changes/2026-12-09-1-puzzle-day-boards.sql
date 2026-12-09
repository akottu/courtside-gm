-- Puzzle day boards with times (2026-12-09).
-- Run BEFORE deploying the code that calls start_puzzle and the new boards.
--
-- puzzle_starts records when a player first opens a day's puzzle; the day
-- boards break ties by how long the try took (opening to saved). Beat the
-- Number and Rescue Job's boards gain a seconds column (dropped and
-- recreated: their return type changes); Higher or Lower and Perfect Team
-- get day boards. Safe to re-run.

begin;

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
-- clock): keeps the first opening, ignores later ones.
create or replace function public.start_puzzle(p_format text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if p_format is null or p_format not in ('perfect-team', 'higher-lower', 'beat-the-number', 'rescue-job') then
    raise exception 'Not a daily puzzle: %', p_format using errcode = '22023';
  end if;
  insert into public.puzzle_starts (user_id, puzzle_id)
  values (auth.uid(), p_format || ':' || to_char(now() at time zone 'America/New_York', 'YYYY-MM-DD'))
  on conflict do nothing;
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

commit;
