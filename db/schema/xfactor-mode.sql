-- ===========================================================================
-- Courtside GM — X-Factor mode
-- Idempotent: safe to run more than once. Run in the Supabase SQL Editor.
-- X-Factor is its own mode now (a Standard draft where every player carries
-- a trait): head-to-head matches can be X-Factor games, and solo X-Factor
-- games are saved for the standings.
-- ===========================================================================

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches
  add constraint matches_mode_valid check (mode is null or mode in ('standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor'));

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games
  add constraint games_mode_valid
  check (mode in ('cpu', 'pvp_async', 'pvp_live', 'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost', 'xfactor'));

notify pgrst, 'reload schema';
