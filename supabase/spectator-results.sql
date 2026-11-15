-- Allow anyone (including anonymous/not-signed-in users) to view finished group matches
-- This enables sharing results links with people who weren't in the draft

drop policy if exists "Anyone can view finished group matches" on public.group_matches;
create policy "Anyone can view finished group matches"
  on public.group_matches for select
  using (status = 'done');

-- Also allow reading the member list for finished matches
drop policy if exists "Anyone can view finished match members" on public.group_members;
create policy "Anyone can view finished match members"
  on public.group_members for select
  using (
    exists (
      select 1 from public.group_matches g
      where g.id = match_id and g.status = 'done'
    )
  );

notify pgrst, 'reload schema';
