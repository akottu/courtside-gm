-- Higher or Lower: finished runs, for the best-streak board.
--
-- Run BEFORE the deploy (the new /api/higher-lower route writes here).

begin;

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

commit;
