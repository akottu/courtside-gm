-- The Weekly Mode from the week of 2026-12-31: any number of tries a day (up to MODE_WEEK_TRIES_PER_DAY), each its
-- own row keyed by its token, and a board for each day of each player's best try, paid the next morning.
-- Run BEFORE the deploy (the new code opens a try per start and reads the day's board).
begin;

-- Each try is its own row now: the token is the key, no longer one row per player per day.
alter table public.mode_week_entries drop constraint if exists mode_week_entries_pkey;
alter table public.mode_week_entries add primary key (token);
drop index if exists public.mode_week_entries_token_idx;
create index if not exists mode_week_entries_day_user_id_idx on public.mode_week_entries (day, user_id);

-- A week's board: each player's best day, wins first, then the series margin,
-- then the final team score (chemistry in), then who finished first; with how
-- many days they've played and the pool of their best day. A one-game mode
-- (Blacktop) shows and ranks by that game's score ('21-14', margin 7), not '1-0'.
create or replace function public.get_mode_week_leaderboard(p_week text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, series_result text, user_won boolean, margin integer,
  team_rating numeric, cpu_rating numeric, played_at timestamptz, gm_title text, category text, days bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with tries as (
    select e.user_id, e.day, g.user_won, g.category, g.played_at,
      case when jsonb_array_length(g.series_log) = 1
        then greatest((g.series_log->0->>'user_score')::integer, (g.series_log->0->>'cpu_score')::integer)::text
          || '-' || least((g.series_log->0->>'user_score')::integer, (g.series_log->0->>'cpu_score')::integer)::text
        else g.series_result end as series_result,
      case when jsonb_array_length(g.series_log) = 1
        then abs((g.series_log->0->>'user_score')::integer - (g.series_log->0->>'cpu_score')::integer)
        else split_part(g.series_result, '-', 1)::integer - split_part(g.series_result, '-', 2)::integer
      end * case when g.user_won then 1 else -1 end as margin,
      coalesce(g.user_final_rating, g.user_avg_rating) as team_rating,
      coalesce(g.cpu_final_rating, g.cpu_avg_rating) as cpu_rating
    from public.mode_week_entries e join public.games g on g.id = e.game_id
    where e.week = p_week
  ),
  best as (
    select distinct on (t.user_id) t.*
    from tries t
    order by t.user_id, t.user_won desc, t.margin desc, t.team_rating desc, t.played_at asc
  ),
  counts as (select t.user_id, count(distinct t.day) as days from tries t group by t.user_id)
  select b.user_id, p.display_name, p.avatar_url, b.series_result, b.user_won, b.margin, b.team_rating,
    b.cpu_rating, b.played_at, p.gm_title, b.category, c.days
  from best b join counts c on c.user_id = b.user_id join public.profiles p on p.id = b.user_id
  order by b.user_won desc, b.margin desc, b.team_rating desc, b.played_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_mode_week_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.get_mode_week_leaderboard(text, integer) to anon, authenticated;

-- A day's board (from 2026-12-31, the Weekly Mode pays each day): each player's best try that day, ranked like
-- the week's board (wins, then the series margin, then the final team score, then who finished first). Same
-- columns as get_mode_week_leaderboard; days is always 1.
create or replace function public.get_mode_week_day_leaderboard(p_day text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, series_result text, user_won boolean, margin integer,
  team_rating numeric, cpu_rating numeric, played_at timestamptz, gm_title text, category text, days bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with tries as (
    select e.user_id, g.user_won, g.category, g.played_at,
      case when jsonb_array_length(g.series_log) = 1
        then greatest((g.series_log->0->>'user_score')::integer, (g.series_log->0->>'cpu_score')::integer)::text
          || '-' || least((g.series_log->0->>'user_score')::integer, (g.series_log->0->>'cpu_score')::integer)::text
        else g.series_result end as series_result,
      case when jsonb_array_length(g.series_log) = 1
        then abs((g.series_log->0->>'user_score')::integer - (g.series_log->0->>'cpu_score')::integer)
        else split_part(g.series_result, '-', 1)::integer - split_part(g.series_result, '-', 2)::integer
      end * case when g.user_won then 1 else -1 end as margin,
      coalesce(g.user_final_rating, g.user_avg_rating) as team_rating,
      coalesce(g.cpu_final_rating, g.cpu_avg_rating) as cpu_rating
    from public.mode_week_entries e join public.games g on g.id = e.game_id
    where e.day = p_day
  ),
  best as (
    select distinct on (t.user_id) t.*
    from tries t
    order by t.user_id, t.user_won desc, t.margin desc, t.team_rating desc, t.played_at asc
  )
  select b.user_id, p.display_name, p.avatar_url, b.series_result, b.user_won, b.margin, b.team_rating,
    b.cpu_rating, b.played_at, p.gm_title, b.category, 1::bigint as days
  from best b join public.profiles p on p.id = b.user_id
  order by b.user_won desc, b.margin desc, b.team_rating desc, b.played_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_mode_week_day_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.get_mode_week_day_leaderboard(text, integer) to anon, authenticated;

commit;
