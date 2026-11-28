-- ===========================================================================
-- Courtside GM — Sunk Cost mode
-- Idempotent: safe to run more than once. Run in the Supabase SQL Editor.
-- Lets head-to-head matches and saved games be Sunk Cost games.
-- ===========================================================================

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches
  add constraint matches_mode_valid check (mode is null or mode in ('standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost'));

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games
  add constraint games_mode_valid
  check (mode in ('cpu', 'pvp_async', 'pvp_live', 'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost'));

notify pgrst, 'reload schema';
