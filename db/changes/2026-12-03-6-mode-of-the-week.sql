-- Mode of the Week: each player's ranked try, and the week's board.
--
-- Run BEFORE the deploy (the new /api/mode-week route writes here, and the
-- home card reads the board).

begin;

-- Mode of the Week (src/domain/progression/modeOfTheWeek.ts): each player's
-- ranked try at a week. The server opens it when the player starts the week's
-- draft (the token is handed out once, so only that first try can count) and
-- links the game when it's saved. A try with no game was never finished.
-- Read by the player (their own) and, through get_mode_week_leaderboard, everyone.
create table if not exists public.mode_week_entries (
  week text not null,                  -- the Thursday the week starts, Eastern ('2026-12-03')
  user_id uuid not null references public.profiles (id) on delete cascade,
  token uuid not null default gen_random_uuid(),
  started_at timestamptz not null default now(),
  game_id uuid references public.games (id) on delete set null,
  primary key (week, user_id)
);
create index if not exists mode_week_entries_user_id_idx on public.mode_week_entries (user_id);
create unique index if not exists mode_week_entries_token_idx on public.mode_week_entries (token);
create index if not exists mode_week_entries_game_id_idx on public.mode_week_entries (game_id);
alter table public.mode_week_entries enable row level security;
revoke all on public.mode_week_entries from anon, authenticated;
grant select (week, user_id, started_at, game_id) on public.mode_week_entries to authenticated;
drop policy if exists "Players read own Mode of the Week tries" on public.mode_week_entries;
create policy "Players read own Mode of the Week tries"
  on public.mode_week_entries for select to authenticated
  using (user_id = (select auth.uid()));

-- A week's board: each player's ranked try, wins first, then the series
-- margin, then the final team score (chemistry in), then who finished first.
create or replace function public.get_mode_week_leaderboard(p_week text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, series_result text, user_won boolean, margin integer,
  team_rating numeric, cpu_rating numeric, played_at timestamptz, gm_title text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.user_id, p.display_name, p.avatar_url, g.series_result, g.user_won,
    (split_part(g.series_result, '-', 1)::integer - split_part(g.series_result, '-', 2)::integer)
      * case when g.user_won then 1 else -1 end as margin,
    coalesce(g.user_final_rating, g.user_avg_rating) as team_rating,
    coalesce(g.cpu_final_rating, g.cpu_avg_rating) as cpu_rating,
    g.played_at, p.gm_title
  from public.mode_week_entries e
    join public.games g on g.id = e.game_id
    join public.profiles p on p.id = e.user_id
  where e.week = p_week
  order by g.user_won desc, margin desc, team_rating desc, g.played_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_mode_week_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.get_mode_week_leaderboard(text, integer) to anon, authenticated;

commit;
