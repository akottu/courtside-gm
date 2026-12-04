-- Rescue Job: each player's try at a day's rescue, and the day's board. Its
-- rating ('rescue-job') goes through record_rated_puzzle (script 9), which
-- takes any format, so nothing else is needed.
--
-- Run BEFORE the deploy (the new /api/rescue-job route writes here, and the
-- page reads the board).

begin;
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
-- sank, best team first; ties by who was first.
create or replace function public.get_rescue_job_board(p_day text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, won boolean, series_result text, team_score real,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.user_id, p.display_name, p.avatar_url, r.won, r.series_result, r.team_score, r.created_at
  from public.rescue_job_results r join public.profiles p on p.id = r.user_id
  where r.day = p_day
  order by r.won desc, r.team_score desc, r.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_rescue_job_board(text, integer) from public, anon, authenticated;
grant execute on function public.get_rescue_job_board(text, integer) to anon, authenticated;

commit;
