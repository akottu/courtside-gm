-- A waiting private match (and its join code) is readable only by its host and
-- invitee; before, any signed-in player could read every waiting match. Joining
-- by code or link still works through peek_match.
-- Can run before or after the deploy: the app never reads another player's
-- private match directly.
begin;

drop policy if exists "Players read own matches" on public.matches;
create policy "Players read own matches"
  on public.matches for select
  to authenticated
  using (
    auth.uid() = host_id or auth.uid() = guest_id or auth.uid() = invitee_id
    or (status = 'waiting' and visibility = 'public')
  );

commit;
