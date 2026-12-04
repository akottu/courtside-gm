-- Public reads narrowed:
--   * profiles: everyone reads only name, avatar, username, title and streak. Coins,
--     purchases, unlocks, the email setting and the rest come only through
--     get_my_profile() (2026-12-04-3), for the player's own row.
--   * group_members: a group's seats are readable by whoever can read the group
--     (its members, its host, players browsing public lobbies, everyone once it's
--     finished), not by everyone.
--
-- Run right AFTER the deploy: the old code reads the player's own row with
-- `select *` from profiles, which this stops. 2026-12-04-3-get-my-profile.sql must
-- have run first.

begin;

revoke select on public.profiles from anon, authenticated;
grant select (id, display_name, avatar_url, username, gm_title, gm_title_reason, streak_count)
  on public.profiles to anon, authenticated;

drop policy if exists "Members read the member list" on public.group_members;
drop policy if exists "Anyone can view finished match members" on public.group_members;
drop policy if exists "Readers of a group read its seats" on public.group_members;
create policy "Readers of a group read its seats"
  on public.group_members for select
  using (exists (select 1 from public.group_matches g where g.id = match_id));

commit;
