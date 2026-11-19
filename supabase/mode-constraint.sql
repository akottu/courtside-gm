-- Expand the games.mode constraint to allow the new game modes.
-- Run this against Supabase SQL editor.

ALTER TABLE public.games DROP CONSTRAINT IF EXISTS games_mode_valid;
ALTER TABLE public.games ADD CONSTRAINT games_mode_valid
  CHECK (mode IN ('cpu', 'pvp_async', 'pvp_live', 'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit'));
