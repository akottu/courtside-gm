-- Achievements kept on the server: each GM's running totals (achievement_progress) and every unlock,
-- permanently (achievement_unlocks). Filled by the bot pass (src/server/achievementsServer.ts), which also pays
-- each unlock's coins. Unlocks used to be worked out in the browser from the latest 500 games only.
--
-- Run BEFORE the deploy: the bot pass and the purchase check use these tables.

begin;
create table if not exists public.achievement_progress (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  totals jsonb not null,               -- src/domain/progression/achievements TotalsJson
  last_at timestamptz,                 -- the newest event replayed
  back_paid boolean not null default false, -- unlocks from before achievements paid coins have been paid for
  updated_at timestamptz not null default now()
);
alter table public.achievement_progress enable row level security;
revoke all on public.achievement_progress from anon, authenticated;

create table if not exists public.achievement_unlocks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id text not null,
  unlocked_at timestamptz not null,    -- when the event that unlocked it happened
  recorded_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);
alter table public.achievement_unlocks enable row level security;
revoke all on public.achievement_unlocks from anon, authenticated;
grant select on public.achievement_unlocks to authenticated;
drop policy if exists "Players read own achievement unlocks" on public.achievement_unlocks;
create policy "Players read own achievement unlocks" on public.achievement_unlocks
  for select to authenticated using (user_id = (select auth.uid()));

commit;
