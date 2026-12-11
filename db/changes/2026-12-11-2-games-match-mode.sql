-- Head-to-head games remember their mode: games.match_mode ('standard',
-- 'blacktop'…) on 'pvp_async'/'pvp_live' rows, so the profile's Best Teams can
-- put a lineup drafted against another GM with that mode's best (it used to show
-- CPU games only, because a head-to-head row didn't say which mode it was).
--
-- Then a one-time fill of the head-to-head games already saved: each gets the
-- mode of the finished match with that player in it, on that pool, whose last
-- move is nearest the game's time (within 10 minutes, as the admin activity feed
-- matches them: src/domain/site/activityFeed.ts matchModeOf). A match from
-- before modes is Standard. A game with no match that fits stays null, and Best
-- Teams leaves it out.
--
-- Run BEFORE the deploy: the profile now reads games.match_mode, and the
-- head-to-head engine writes it.
--
-- Before running, count the rows the fill will look at (read-only):
--   select count(*) from public.games where mode in ('pvp_async', 'pvp_live');

begin;

alter table public.games add column if not exists match_mode text;

alter table public.games drop constraint if exists games_match_mode_h2h;
alter table public.games add constraint games_match_mode_h2h check (
  match_mode is null or mode in ('pvp_async', 'pvp_live')
);

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-11-games-match-mode') then
    raise notice 'already done';
    return;
  end if;

  update public.games g
  set match_mode = p.match_mode
  from (
    select g2.id, (
      select coalesce(m.mode, 'standard')
      from public.matches m
      where m.status = 'done'
        and m.category = g2.category
        and g2.user_id in (m.host_id, m.guest_id)
        and m.last_move_at between g2.played_at - interval '10 minutes' and g2.played_at + interval '10 minutes'
      order by abs(extract(epoch from (m.last_move_at - g2.played_at)))
      limit 1
    ) as match_mode
    from public.games g2
    where g2.mode in ('pvp_async', 'pvp_live') and g2.match_mode is null
  ) p
  where p.id = g.id and p.match_mode is not null;

  insert into public.one_time_updates (id) values ('2026-12-11-games-match-mode');
end $$;

commit;

-- Afterwards, the head-to-head games still without a mode (read-only):
--   select count(*) from public.games where mode in ('pvp_async', 'pvp_live') and match_mode is null;
