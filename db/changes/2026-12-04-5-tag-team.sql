-- Tag Team: two teams of GMs draft a shared roster each and play a best-of-7.
-- A group can be a Tag Team, each member has a team, and a team gets its own
-- chat that only its members can read or write.
--
-- Run BEFORE the deploy: the new code creates Tag Team groups, sets members'
-- teams and sends team chat.

begin;

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games add constraint games_mode_valid check (mode in (
  'cpu', 'pvp_async', 'pvp_live',
  'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost',
  'xfactor', 'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill',
  'open-book', 'luxury-tax', 'steal', 'bidding-war', 'read-the-room', 'tag-team'
));

alter table public.group_matches drop constraint if exists group_matches_mode_valid;
alter table public.group_matches add constraint group_matches_mode_valid
  check (mode in ('playoff-run', 'gauntlet', 'sealed-list', 'read-the-room', 'tag-team'));

alter table public.group_members add column if not exists team smallint;
alter table public.group_members drop constraint if exists group_members_team_valid;
alter table public.group_members add constraint group_members_team_valid check (team is null or team in (0, 1));

-- Whether the caller is on this team in this group (its team chat).
create or replace function public.is_group_team_member(p_match uuid, p_team smallint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.match_id = p_match and m.user_id = (auth.uid())::text and m.team = p_team
  );
$$;
revoke all on function public.is_group_team_member(uuid, smallint) from public, anon, authenticated;
grant execute on function public.is_group_team_member(uuid, smallint) to anon, authenticated;

alter table public.chat_messages add column if not exists team smallint;
alter table public.chat_messages drop constraint if exists chat_team_valid;
alter table public.chat_messages add constraint chat_team_valid
  check (team is null or (group_id is not null and team in (0, 1)));

drop policy if exists "Anyone can read chat" on public.chat_messages;
create policy "Anyone can read chat"
  on public.chat_messages for select
  -- A Tag Team's team chat is for that team only.
  using (team is null or public.is_group_team_member(group_id, team));

drop policy if exists "Players send chat in their own games" on public.chat_messages;
create policy "Players send chat in their own games"
  on public.chat_messages for insert
  to authenticated
  -- Anyone can read a game's chat; only its players (and a group's host) can write in it,
  -- and only a team's members in its team chat.
  with check (
    auth.uid() = user_id
    and (
      (match_id is not null and exists (
        select 1 from public.matches m where m.id = match_id and auth.uid() in (m.host_id, m.guest_id)
      ))
      or (group_id is not null and (
        public.is_group_member(group_id)
        or exists (select 1 from public.group_matches g where g.id = group_id and g.host_id = auth.uid())
      ))
    )
    and (team is null or public.is_group_team_member(group_id, team))
  );

commit;
