-- Challenges are written only by the server now (/api/challenges): the browser's insert and claim go, and so do the
-- one-challenger columns, whose rows 2027-01-01-1 copied into challenge_attempts.
-- Run AFTER the deploy (the old code still inserts and claims from the browser until the new code is live).
begin;

drop policy if exists "Signed-in users can create challenges" on public.challenges;
drop policy if exists "Signed-in users can claim unclaimed challenges" on public.challenges;
revoke insert, update on public.challenges from anon, authenticated;

drop index if exists public.challenges_challenger_idx;
alter table public.challenges
  drop column if exists challenger_id,
  drop column if exists challenger_name,
  drop column if exists challenger_avatar,
  drop column if exists challenger_roster,
  drop column if exists challenger_series,
  drop column if exists challenger_team_rating,
  drop column if exists completed_at;

commit;
