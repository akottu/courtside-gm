-- Add gm_title column to profiles
alter table public.profiles add column if not exists gm_title text;

-- Set initial titles for all existing players
update public.profiles set gm_title = 'The Creator' where id = '2cf5de8c-443a-4074-9270-f2be934cd6a4';
update public.profiles set gm_title = 'Heartbreak Kid' where id = '4f29fe62-90d1-4dae-b0ad-4a94d0646886';
update public.profiles set gm_title = 'Untouchable' where id = 'dcc25f1b-5fb5-4c57-a984-7a883922b0e3';
update public.profiles set gm_title = 'The Underdog' where id = 'f625a0b8-a291-4a66-9f32-7acfabdd217c';
update public.profiles set gm_title = 'The Historian' where id = 'ef1f33d4-20e2-4697-a901-43ef782df677';
update public.profiles set gm_title = 'The Scrapper' where id = 'c7c7ea5c-9c60-4098-a513-126092bb0232';
update public.profiles set gm_title = 'Ice Veins' where id = '284ee1ee-6e24-46e5-86c4-672e71816ea8';
update public.profiles set gm_title = 'The Prospect' where id = 'fdffa91f-8e72-4c78-89ab-6c229313ed96';
update public.profiles set gm_title = 'The Closer' where id = '5dfd3b25-3a33-441b-be77-27e7ca90dc98';
update public.profiles set gm_title = 'The Contender' where id = '8e3c6d47-ee7d-479f-8ecf-43504baf4efa';
update public.profiles set gm_title = 'The Wildcard' where id = '98f76b66-7c7a-4d06-a7c0-5472ec83a8f2';
update public.profiles set gm_title = 'The Gritty' where id = 'de54e56a-e6a5-4683-bcc9-79ef5d4f5106';
update public.profiles set gm_title = 'The Natural' where id = '7c436e17-fae1-4d0b-9eaf-45d13c819f21';
update public.profiles set gm_title = 'The Phenom' where id = '920c6a3e-10ec-4a25-9508-163beba38bf7';
update public.profiles set gm_title = 'The Challenger' where id = '2aef5ff3-c6db-4c59-8090-9b7f3a9a60b5';
update public.profiles set gm_title = 'The Rookie' where id = '8b1340b3-9b62-4f3c-8d71-61375ac67d15';
update public.profiles set gm_title = 'The Scout' where id = '7ce9a0ab-2017-4cee-981d-66e482ff827b';

-- Expose gm_title in the leaderboard function
drop function if exists public.get_leaderboard(integer, integer);
create function public.get_leaderboard(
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
  net_wins bigint,
  gm_title text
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
      count(*) filter (where g.user_won) - count(*) filter (where not g.user_won) as net_wins,
      p.gm_title
    from public.profiles p
      join public.games g on g.user_id = p.id and g.mode = 'cpu'
    group by p.id, p.display_name, p.avatar_url, p.gm_title
    having count(g.id) >= greatest(coalesce(p_min_games, 5), 1)
  ) s
  order by s.net_wins desc, s.win_pct desc, s.games_played desc, s.display_name asc
  limit least(greatest(coalesce(p_limit, 10), 1), 100);
$$;

revoke all on function public.get_leaderboard(integer, integer) from public;
grant execute on function public.get_leaderboard(integer, integer) to anon, authenticated;

-- Expose gm_title in the challenge leaderboard too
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
  played_at timestamptz,
  gm_title text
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
         b.margin, b.team_rating, b.cpu_rating, c.attempts, c.tries_to_best, b.played_at,
         p.gm_title
  from best b
    join counts c on c.user_id = b.user_id
    join public.profiles p on p.id = b.user_id
  order by b.margin desc, b.team_rating desc, c.tries_to_best asc, b.played_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

revoke all on function public.get_challenge_leaderboard(text, integer) from public;
grant execute on function public.get_challenge_leaderboard(text, integer) to anon, authenticated;

-- Function to get a single player's stats for title generation
create or replace function public.get_player_title_stats(p_user_id uuid)
returns table (
  display_name text,
  games bigint,
  wins bigint,
  losses bigint,
  avg_rating numeric,
  sweeps bigint,
  comebacks bigint,
  heartbreakers bigint,
  fav_pool text,
  best_team numeric,
  worst_winning_team numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.display_name,
    count(g.id) as games,
    count(*) filter (where g.user_won) as wins,
    count(*) filter (where not g.user_won) as losses,
    round(avg(g.user_avg_rating), 1) as avg_rating,
    count(*) filter (where g.series_result = '4-0' and g.user_won) as sweeps,
    count(*) filter (where g.series_result = '4-3' and g.user_won) as comebacks,
    count(*) filter (where g.series_result = '4-3' and not g.user_won) as heartbreakers,
    mode() within group (order by g.category) as fav_pool,
    max(g.user_avg_rating) as best_team,
    min(g.user_avg_rating) filter (where g.user_won) as worst_winning_team
  from public.profiles p
    left join public.games g on g.user_id = p.id and g.mode = 'cpu'
  where p.id = p_user_id
  group by p.id, p.display_name;
$$;

revoke all on function public.get_player_title_stats(uuid) from public;
grant execute on function public.get_player_title_stats(uuid) to service_role;

notify pgrst, 'reload schema';
