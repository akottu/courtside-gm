-- 00 Setup: shared pieces every other file can rely on.
--
-- Run the files in db/schema/ in number order on a fresh Supabase project.
-- Each is safe to re-run. See db/DESIGN.md for what each table is for.
--
-- Privileges pattern used in every file: Supabase grants every privilege on
-- a new table to anon and authenticated, so each table starts with
-- `revoke all … from anon, authenticated`, then grants back only what the
-- browser needs. RLS policies then decide which rows.

-- One-time data updates that must never run twice (e.g. the 2026-11 rating
-- stretch). A script checks for its id here before changing data.
create table if not exists public.one_time_updates (
  id text primary key,
  done_at timestamptz not null default now()
);
alter table public.one_time_updates enable row level security;
revoke all on public.one_time_updates from anon, authenticated;
