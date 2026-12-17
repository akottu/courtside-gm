-- 07 Economy: the coin ledger, email send log and daily streaks. Server only
-- (src/server/rewards.ts, /api/purchase, the cron jobs). Coin balances and
-- purchases live on profiles (01).

-- Every coin award, once: the primary key stops the same award twice.
-- The daily cap (10,000) is summed from here by Eastern day.
create table if not exists public.coin_awards (
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null,                -- 'game', 'streak', 'mission', 'weekly_mission', …
  ref text not null,                   -- game id, day, or day/week + mission index
  amount integer not null check (amount > 0),
  day text not null,                   -- Eastern day, e.g. '2026-11-25'
  created_at timestamptz not null default now(),
  primary key (user_id, source, ref)
);
create index if not exists coin_awards_user_day_idx on public.coin_awards (user_id, day);
alter table public.coin_awards enable row level security;
revoke all on public.coin_awards from anon, authenticated;

-- One email of each kind per player per day.
create table if not exists public.email_sends (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,                  -- e.g. 'leaderboard_alert'
  day text not null,                   -- Eastern day
  created_at timestamptz not null default now(),
  primary key (user_id, kind, day)
);
alter table public.email_sends enable row level security;
revoke all on public.email_sends from anon, authenticated;

-- Add coins to a balance in one statement.
create or replace function public.award_coins_server(uid uuid, amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Awards only add: a negative amount is a server bug, never a way to take coins.
  if amount < 0 then
    raise exception 'award_coins_server: amount must not be negative (got %)', amount using errcode = '22023';
  end if;
  update profiles set coins = coins + amount where id = uid;
end;
$$;
revoke all on function public.award_coins_server(uuid, integer) from public, anon, authenticated;
grant execute on function public.award_coins_server(uuid, integer) to service_role;

-- Count today (Eastern) toward the player's streak. Returns the streak,
-- whether this was the first visit today, and the best streak.
create or replace function public.update_daily_streak(p_user_id uuid)
returns table (streak integer, is_new_day boolean, best integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_last date;
  v_streak integer;
  v_best integer;
  v_new_day boolean := false;
begin
  v_today := (now() at time zone 'America/New_York')::date;

  select p.streak_count, p.streak_last_date, p.best_streak
  into v_streak, v_last, v_best
  from public.profiles p
  where p.id = p_user_id;

  if v_last is null or v_last < v_today - interval '1 day' then
    v_streak := 1;
    v_new_day := true;
  elsif v_last = v_today - interval '1 day' then
    v_streak := v_streak + 1;
    v_new_day := true;
  else
    v_new_day := false;
  end if;

  if v_new_day then
    if v_streak > v_best then
      v_best := v_streak;
    end if;
    update public.profiles
    set streak_count = v_streak,
        streak_last_date = v_today,
        best_streak = v_best
    where id = p_user_id;
  end if;

  return query select v_streak as streak, v_new_day as is_new_day, v_best as best;
end;
$$;
revoke all on function public.update_daily_streak(uuid) from public, anon, authenticated;
grant execute on function public.update_daily_streak(uuid) to service_role;

-- Achievements, kept on the server (src/server/achievementsServer.ts, run by the bot pass): each GM's
-- running totals and the newest event replayed, so a pass replays only what's new, and every unlock,
-- permanently. Coins for each unlock are in coin_awards (source 'achievement', ref = the achievement id).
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
