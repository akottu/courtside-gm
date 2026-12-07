-- Tag Team: teammates see each other's bids on the player up (their team's
-- bid is the total), so they can tell what the team has put in before it
-- resolves. The other team still sees nothing until the player is decided.
--
-- Run BEFORE the deploy: the new page reads teammates' bids. (Run after, and
-- teammates just don't show until it's in.)

begin;

create or replace function public.is_group_teammate(p_match uuid, p_user text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members me
    join public.group_members them on them.match_id = me.match_id and them.team = me.team
    where me.match_id = p_match and me.user_id = (auth.uid())::text and me.team is not null
      and them.user_id = p_user
  );
$$;
revoke all on function public.is_group_teammate(uuid, text) from public, anon, authenticated;
grant execute on function public.is_group_teammate(uuid, text) to anon, authenticated;

drop policy if exists "Members read their own round bids" on public.group_round_bids;
drop policy if exists "Members read their own and their teammates' round bids" on public.group_round_bids;
create policy "Members read their own and their teammates' round bids"
  on public.group_round_bids for select
  using (user_id = (auth.uid())::text or public.is_group_teammate(match_id, user_id));

commit;
