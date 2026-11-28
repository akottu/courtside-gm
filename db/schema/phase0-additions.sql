-- Phase 0, part A: tables the new server code needs.
-- Run this BEFORE deploying the Phase 0 code. It only adds things, nothing
-- existing changes, and it is safe to re-run.

-- Coin ledger. Every coin award the server makes (games, missions, streaks)
-- is recorded here first. The primary key makes each award happen once, and
-- the per-day rows let the server cap how much one player earns per day.
create table if not exists public.coin_awards (
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null,            -- 'game', 'streak', 'mission', 'weekly_mission'
  ref text not null,               -- game id, day, or day/week + mission index
  amount integer not null check (amount > 0),
  day text not null,               -- Eastern day, e.g. '2026-11-25'
  created_at timestamptz not null default now(),
  primary key (user_id, source, ref)
);
create index if not exists coin_awards_user_day_idx on public.coin_awards (user_id, day);

-- Server-only: RLS on with no policies, so browsers can't read or write it.
alter table public.coin_awards enable row level security;

-- One row per email of a given kind sent to a player on a given day, so
-- alerts like the leaderboard email go out at most once a day.
create table if not exists public.email_sends (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,              -- e.g. 'leaderboard_alert'
  day text not null,               -- Eastern day
  created_at timestamptz not null default now(),
  primary key (user_id, kind, day)
);

alter table public.email_sends enable row level security;
