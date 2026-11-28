-- Store each game's starting budget so Deficit standings can rank the
-- biggest budget gap a GM has won from. Safe to re-run.
-- Run this in the Supabase SQL editor.

ALTER TABLE public.games ADD COLUMN IF NOT EXISTS start_budget smallint;
