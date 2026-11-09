-- Weekly tournament table (originally daily, now weekly — "date" stores week string like "2026-W46")
create table if not exists public.daily_tournaments (
  id uuid primary key default gen_random_uuid(),
  date text not null unique,
  pool_id text not null,
  pool_name text not null,
  status text not null default 'open' check (status in ('open', 'full', 'resolved')),
  entries jsonb not null default '[]'::jsonb,
  bracket jsonb,           -- resolved bracket with results
  winner_id uuid,
  winner_name text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- Index for quick lookups
create index if not exists idx_daily_tournaments_date on public.daily_tournaments(date desc);

-- RLS: anyone can read, only authenticated can join
alter table public.daily_tournaments enable row level security;

drop policy if exists "Anyone can read tournaments" on public.daily_tournaments;
create policy "Anyone can read tournaments" on public.daily_tournaments
  for select using (true);

drop policy if exists "Auth users can update tournaments" on public.daily_tournaments;
create policy "Auth users can update tournaments" on public.daily_tournaments
  for update using (auth.uid() is not null);

drop policy if exists "Service role can insert tournaments" on public.daily_tournaments;
create policy "Service role can insert tournaments" on public.daily_tournaments
  for insert with check (true);

-- Migration: change date column from date to text for weekly format
-- Run this if the table already exists with date type:
-- ALTER TABLE public.daily_tournaments ALTER COLUMN date TYPE text USING date::text;

notify pgrst, 'reload schema';
