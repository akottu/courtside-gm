-- 02 Games: every finished game against the CPU (every mode), plus the
-- leaderboards built from them.
--
-- Known gap (fixes.md 5.1): the browser computes the result and inserts the
-- row itself. Coin rewards are decided on the server (/api/games/rewards).

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  mode text not null default 'cpu',
  category text not null,              -- the player pool id
  challenge_week text,                 -- set when the game counts for the weekly challenge
  user_roster jsonb not null,
  cpu_roster jsonb not null,
  user_avg_rating numeric(5, 2) not null,
  cpu_avg_rating numeric(5, 2) not null,
  user_final_rating numeric(5, 2),
  cpu_final_rating numeric(5, 2),
  start_budget smallint,
  series_result text not null,         -- "4-2", winner's wins first
  user_won boolean not null,
  draft_history jsonb not null default '[]'::jsonb,
  series_log jsonb not null default '[]'::jsonb,
  opponent_name text,
  -- Head-to-head games (mode 'pvp_async'/'pvp_live'): the mode the match was
  -- played in ('standard', 'blacktop'…); group games (mode 'group'): the
  -- group's ('playoff-run', 'sealed-list', 'read-the-room', 'tag-team',
  -- 'group-gauntlet'). So the profile's Best Teams can put the lineup with
  -- that mode's. Null on every other game.
  match_mode text,
  recap_text text,
  recap_source text,
  -- Rated games against a CPU level: written once by the server when the
  -- rewards are claimed (rating_change set means it has been rated).
  cpu_tier text,
  cpu_rating integer,
  rating_change integer,
  rating_after integer,
  -- Resigned during the draft (against the CPU): saved as a loss with whatever
  -- was drafted, rated as a loss, and paid no coins.
  resigned boolean not null default false,
  played_at timestamptz not null default now(),
  constraint games_series_result_format check (series_result ~ '^[0-9]+-[0-9]+$'),
  constraint games_recap_source_valid check (recap_source is null or recap_source in ('ai', 'template'))
);

-- match_mode is only for head-to-head and group games.
alter table public.games drop constraint if exists games_match_mode_h2h;
alter table public.games add constraint games_match_mode_h2h check (
  match_mode is null or mode in ('pvp_async', 'pvp_live', 'group')
);

-- Every mode a game can be saved under. Add a mode here (and in a change
-- script for production) before shipping it, or its saves fail.
alter table public.games drop constraint if exists games_mode_valid;
alter table public.games add constraint games_mode_valid check (mode in (
  'cpu', 'pvp_async', 'pvp_live', 'group',
  'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost',
  'xfactor', 'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill',
  'open-book', 'luxury-tax', 'steal', 'bidding-war', 'read-the-room', 'tag-team', 'cinderella', 'survivor',
  'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market', 'franchise-tag', 'pick-auction',
  'give-and-take', 'locker-room'
));

create index if not exists games_user_played_at_idx on public.games (user_id, played_at desc);
create index if not exists games_user_category_idx on public.games (user_id, category);
create index if not exists games_mode_user_idx on public.games (mode, user_id);
create index if not exists games_challenge_week_idx on public.games (challenge_week, user_id) where challenge_week is not null;

alter table public.games enable row level security;
-- Read by anyone; written only by the server (POST /api/games checks the mode is
-- open and keeps the rating columns for itself; head-to-head and group games are
-- saved by their engines).
revoke all on public.games from anon, authenticated;
grant select on public.games to anon, authenticated;

drop policy if exists "Anyone can read games" on public.games;
create policy "Anyone can read games"
  on public.games for select
  using (true);
drop policy if exists "Users can insert own games" on public.games;

-- Classic leaderboard: net wins against the CPU, at least p_min_games.
create or replace function public.get_leaderboard(p_min_games integer default 5, p_limit integer default 10)
returns table (
  user_id uuid, display_name text, avatar_url text, games_played bigint, wins bigint, losses bigint,
  win_pct numeric, avg_team_rating numeric, net_wins bigint, gm_title text
)
language sql
stable
security definer
set search_path = ''
as $$
  select *
  from (
    select p.id as user_id, p.display_name, p.avatar_url,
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
revoke all on function public.get_leaderboard(integer, integer) from public, anon, authenticated;
grant execute on function public.get_leaderboard(integer, integer) to anon, authenticated;

-- Weekly challenge: each player's best run of the week.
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

-- The Weekly Mode (src/domain/progression/modeOfTheWeek.ts): each try a player
-- makes at a day of a week. The server opens one each time the player starts
-- the day's draft (up to MODE_WEEK_TRIES_PER_DAY a day; weeks before 2026-12-31
-- allowed only the first) and links the game when it's saved, by the try's
-- one-time token. A try with no game was never finished.
-- Read by the player (their own) and, through get_mode_week_leaderboard, everyone.
create table if not exists public.mode_week_entries (
  week text not null,                  -- the Thursday the week starts, Eastern ('2026-12-03')
  day text not null,                   -- the Eastern day of the try ('2026-12-05'): one a day
  user_id uuid not null references public.profiles (id) on delete cascade,
  token uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  game_id uuid references public.games (id) on delete set null
);
create index if not exists mode_week_entries_user_id_idx on public.mode_week_entries (user_id);
create index if not exists mode_week_entries_day_user_id_idx on public.mode_week_entries (day, user_id);
create index if not exists mode_week_entries_game_id_idx on public.mode_week_entries (game_id);
alter table public.mode_week_entries enable row level security;
revoke all on public.mode_week_entries from anon, authenticated;
grant select (week, day, user_id, started_at, game_id) on public.mode_week_entries to authenticated;
drop policy if exists "Players read own Mode of the Week tries" on public.mode_week_entries;
create policy "Players read own Mode of the Week tries"
  on public.mode_week_entries for select to authenticated
  using (user_id = (select auth.uid()));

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

-- A player's stats for their AI-written GM title (src/server/gmTitles.ts). Server only.
create or replace function public.get_player_title_stats(p_user_id uuid)
returns table (
  display_name text, games bigint, wins bigint, losses bigint, avg_rating numeric, sweeps bigint,
  comebacks bigint, heartbreakers bigint, fav_pool text, best_team numeric, worst_winning_team numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.display_name, count(g.id),
    count(*) filter (where g.user_won),
    count(*) filter (where not g.user_won),
    round(avg(g.user_avg_rating), 1),
    count(*) filter (where g.series_result = '4-0' and g.user_won),
    count(*) filter (where g.series_result = '4-3' and g.user_won),
    count(*) filter (where g.series_result = '4-3' and not g.user_won),
    mode() within group (order by g.category),
    max(g.user_avg_rating),
    min(g.user_avg_rating) filter (where g.user_won)
  from public.profiles p
    left join public.games g on g.user_id = p.id
  where p.id = p_user_id
  group by p.id, p.display_name;
$$;
revoke all on function public.get_player_title_stats(uuid) from public, anon, authenticated;
grant execute on function public.get_player_title_stats(uuid) to service_role;
