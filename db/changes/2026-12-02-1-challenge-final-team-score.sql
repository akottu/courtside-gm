-- Weekly Challenge standings: show and rank by the final team score
-- (chemistry in, position penalties in), as the results screen shows it,
-- rather than the raw average. Older games without a final score keep the average.
--
-- Run before or after the deploy (the app reads the same columns either way).

begin;

create or replace function public.get_challenge_leaderboard(p_week text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, series_result text, user_won boolean, margin integer,
  team_rating numeric, cpu_rating numeric, attempts bigint, tries_to_best bigint, played_at timestamptz,
  gm_title text
)
language sql
stable
security definer
set search_path = ''
as $$
  with runs as (
    select g.user_id, g.series_result, g.user_won,
      (split_part(g.series_result, '-', 1)::integer - split_part(g.series_result, '-', 2)::integer)
        * case when g.user_won then 1 else -1 end as margin,
      -- The final team scores (chemistry in), as the results screen shows them.
      coalesce(g.user_final_rating, g.user_avg_rating) as team_rating,
      coalesce(g.cpu_final_rating, g.cpu_avg_rating) as cpu_rating, g.played_at
    from public.games g where g.challenge_week = p_week
  ),
  best as (
    select distinct on (r.user_id) r.*
    from runs r order by r.user_id, r.margin desc, r.team_rating desc, r.played_at asc
  ),
  counts as (
    select b.user_id, count(*) as attempts,
      count(*) filter (where r.played_at <= b.played_at) as tries_to_best
    from best b join runs r on r.user_id = b.user_id group by b.user_id
  )
  select b.user_id, p.display_name, p.avatar_url, b.series_result, b.user_won,
    b.margin, b.team_rating, b.cpu_rating, c.attempts, c.tries_to_best, b.played_at, p.gm_title
  from best b join counts c on c.user_id = b.user_id join public.profiles p on p.id = b.user_id
  order by b.margin desc, b.team_rating desc, c.tries_to_best asc, b.played_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_challenge_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.get_challenge_leaderboard(text, integer) to anon, authenticated;

commit;
