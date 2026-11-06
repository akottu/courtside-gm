-- "Beat my lineup" challenge links
-- Run this in the Supabase SQL Editor.

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id),
  creator_name text not null,
  creator_avatar text,
  category text not null,
  -- The exact draft pool: ordered array of player IDs so the challenger
  -- faces the same 10 players in the same order.
  pool jsonb not null,
  -- Creator's finished game state
  creator_roster jsonb not null,
  creator_series jsonb not null,
  creator_team_rating numeric not null,
  -- Challenger's result (filled when someone completes the challenge)
  challenger_id uuid references auth.users(id),
  challenger_name text,
  challenger_avatar text,
  challenger_roster jsonb,
  challenger_series jsonb,
  challenger_team_rating numeric,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Anyone can read challenges (needed to load a challenge link).
-- Only the creator can insert. Anyone signed in can claim (update) an unclaimed challenge.
alter table public.challenges enable row level security;

create policy "Anyone can read challenges"
  on public.challenges for select using (true);

create policy "Signed-in users can create challenges"
  on public.challenges for insert
  with check (auth.uid() = creator_id);

create policy "Signed-in users can claim unclaimed challenges"
  on public.challenges for update
  using (challenger_id is null and auth.uid() != creator_id)
  with check (auth.uid() = challenger_id);
