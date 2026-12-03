-- Beat the Number: each player's try at a day's puzzle, and the day's board.
--
-- Run BEFORE the deploy (the new /api/beat-the-number route writes here, and
-- the page reads the board).

begin;

-- Beat the Number (src/domain/modes/beatTheNumber.ts): each player's one try at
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

-- A day's board: winners by what they spent (least first), then who was first;
-- then the series that were lost.
create or replace function public.get_beat_number_board(p_day text, p_limit integer default 50)
returns table (
  user_id uuid, display_name text, avatar_url text, cost integer, won boolean, series_result text, par integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.user_id, p.display_name, p.avatar_url, r.cost, r.won, r.series_result, r.par, r.created_at
  from public.beat_number_results r join public.profiles p on p.id = r.user_id
  where r.day = p_day
  order by r.won desc, r.cost asc, r.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_beat_number_board(text, integer) from public, anon, authenticated;
grant execute on function public.get_beat_number_board(text, integer) to anon, authenticated;

commit;
