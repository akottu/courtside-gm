-- ===========================================================================
-- Host-only group drafts
-- A host can run a private sealed-list group without taking a seat: they
-- remove GMs from the lobby, start the draft with a deadline they pick, and
-- call time once it passes. Run this once in the Supabase SQL Editor.
-- ===========================================================================

alter table public.group_matches add column if not exists host_plays boolean not null default true;

-- The host can always read their own group and its member list, seated or not.
-- (Lists and round bids stay readable only by their owner.)
drop policy if exists "Members read their group matches" on public.group_matches;
create policy "Members read their group matches"
  on public.group_matches for select
  to authenticated
  using (
    (status = 'waiting' and visibility = 'public')
    or public.is_group_member(id)
    or host_id = auth.uid()
  );

drop policy if exists "Members read the member list" on public.group_members;
create policy "Members read the member list"
  on public.group_members for select
  to authenticated
  using (
    public.is_group_member(match_id)
    or exists (
      select 1 from public.group_matches g
      where g.id = match_id
        and ((g.status = 'waiting' and g.visibility = 'public') or g.host_id = auth.uid())
    )
  );

notify pgrst, 'reload schema';
