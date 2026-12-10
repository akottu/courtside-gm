-- Puzzle recaps on every device (2026-12-09).
-- Run BEFORE deploying the code that reopens a played puzzle's recap. Safe to re-run.
--
-- get_my_puzzle_day also returns the picks (Perfect Team, Beat the Number) and
-- moves (Rescue Job) of the caller's try, so the puzzle reopens to its recap.
-- Same return type, so it's a plain replace.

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
