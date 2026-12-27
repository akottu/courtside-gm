-- One-time data update (no schema change): jerseys were redone (src/domain/progression/jerseyKits.ts). The jersey
-- slot's tabs are now Default, Colors, Teams, Premium and Legends, and a jersey's five tiers are its kits (Home, Road,
-- Alternate, City, All-Star for a team or legend), so a team's other kits are no longer sold on their own.
--
-- 1. Each team kit bought ("uniform:<team>:<kit>", 1,000 coins: COINS.TEAM_KIT_PRICE) is taken off and refunded.
-- 2. The kit worn ("u" in the style) comes off; the jersey stays on.
-- 3. Everyone refunded gets a bell notification saying what came back.
--
-- Legend jersey tiers (jersey:<key>@2 to @5) carry over as they are: each tier is now one of the jersey's kits. Nobody
-- owned a Monstars or Goon Squad jersey (retired from the Legends) when this was written.
--
-- Run AFTER the deploy (the old code still sells the kits). Recorded in one_time_updates: runs once. Check first
-- (read-only):
--   select id, purchased_cosmetics, avatar_url from public.profiles
--   where exists (select 1 from unnest(purchased_cosmetics) i where i like 'uniform:%')
--      or (avatar_url like 'style:%' and substr(avatar_url, 7)::jsonb ? 'u');

begin;

do $$
declare
  kit_price constant int := 1000;
  p record;
  kits int;
  style jsonb;
  new_avatar text;
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-27-jerseys-redone') then
    raise notice 'already done';
    return;
  end if;

  for p in
    select id, purchased_cosmetics, avatar_url from public.profiles
    where exists (select 1 from unnest(purchased_cosmetics) i where i like 'uniform:%')
       or (avatar_url like 'style:%' and substr(avatar_url, 7)::jsonb ? 'u')
  loop
    select count(*) into kits from unnest(p.purchased_cosmetics) i where i like 'uniform:%';
    new_avatar := p.avatar_url;
    if p.avatar_url like 'style:%' then
      style := substr(p.avatar_url, 7)::jsonb;
      if style ? 'u' then
        new_avatar := 'style:' || (style - 'u')::text;
      end if;
    end if;

    update public.profiles
    set purchased_cosmetics = array(select i from unnest(p.purchased_cosmetics) i where i not like 'uniform:%'),
        coins = coins + kits * kit_price,
        avatar_url = new_avatar
    where id = p.id;

    if kits > 0 then
      insert into public.in_app_notifications (user_id, type, title, body, link)
      values (
        p.id,
        'coins',
        'Jerseys were redone',
        'Every jersey now has five kits as its tiers, so team kits aren''t sold on their own anymore. We refunded '
        || to_char(kits * kit_price, 'FM999,999,999') || ' coins for the kits you bought.',
        '/profile'
      );
    end if;
  end loop;

  insert into public.one_time_updates (id) values ('2026-12-27-jerseys-redone');
end $$;

commit;
