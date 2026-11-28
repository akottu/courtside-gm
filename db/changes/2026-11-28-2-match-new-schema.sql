-- Make production match the new db/schema/ files exactly.
--
-- Run after 2026-11-28-1-production-catch-up.sql. One transaction; safe to
-- re-run; no deploy has to come first.

begin;

-- is_group_member compared group_members.user_id (text since guests joined)
-- with auth.uid() (uuid). Postgres has no text = uuid comparison, so the
-- check errored instead of answering, and signed-in members couldn't read
-- their own active group drafts from the browser.
create or replace function public.is_group_member(p_match uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m where m.match_id = p_match and m.user_id = (auth.uid())::text
  );
$$;

-- Covered by "Anyone can read games".
drop policy if exists "Users can read own games" on public.games;

-- Tables only the server touches: the browser can't read them either.
-- (RLS already returned nothing; now the grants say so.)
revoke all on
  public.one_time_updates,
  public.admins,
  public.match_secrets,
  public.match_secret_states,
  public.group_secrets,
  public.group_gauntlet_runs,
  public.group_gauntlet_rounds,
  public.guest_tokens,
  public.coin_awards,
  public.email_sends,
  public.poll_votes,
  public.funnel_events
from anon, authenticated;

commit;

notify pgrst, 'reload schema';
