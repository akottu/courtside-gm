-- ===========================================================================
-- Courtside GM — X-Factor for Custom Games
-- Idempotent: safe to run more than once. Run in the Supabase SQL Editor.
-- A head-to-head match can have X-Factor on (traits on every player). Those
-- matches are never rated.
-- ===========================================================================

alter table public.matches add column if not exists xfactor boolean not null default false;

notify pgrst, 'reload schema';
