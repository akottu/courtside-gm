-- One-time data update (no schema change): courts were redone to match the name colors, rings and banners
-- (src/domain/progression/courtStyles.ts): 12 solids, 32 teams and 16 Premium gradients, each with five floors (Home,
-- Alternate, Blacktop, Cup, City), every one just bought. The locker's teams are now the 30 franchises, the
-- SuperSonics and the Bobcats: the other eight retro teams (VAN, WSB, BUF, CIN, KEN, SYR, STL, VIR) are gone from
-- every slot.
--
-- 1. The Premium sets' courts are gone. A set whose name is one of the Premium gradients carries over to that court
--    at the same tiers: set-inferno -> inferno, set-sunset -> sunset, set-neon -> neon, set-aurora -> aurora,
--    set-dynasty -> dynasty, set-prism -> prism, set-glacier -> glacier, set-meadow -> citrus. Already owning that
--    court's tier: a quarter of that tier's set price back instead.
-- 2. The other eight set courts (spirit, lightning, dusk, lagoon, voltage, nebula, eclipse, gold) are retired: each
--    owned tier gives back a quarter of that tier's set price (2,500, 3,750, 6,250, 12,500, 25,000).
-- 3. The Colors courts (court-red ... court-black), the styles to build courts in (mix-solid, mix-fade, mix-stripes,
--    mix-checker) and the twelve story courts are retired too; nobody owned one when this was written, but any found
--    give back what they cost (a Colors court 500, 1,000, 2,000, 5,000, 10,000 a tier; a style its price times 1, 2,
--    4, 10, 20; a story court 10,000, 15,000, 25,000, 50,000, 100,000).
-- 4. The eight retired teams' name colors, rings and banners give back their team price per tier (2,500, 3,750,
--    5,000, 6,250, 7,500), and their courts the old team court price (2,500, 5,000, 10,000, 25,000, 50,000).
-- 5. A GM wearing a carried-over set court now wears its Premium court (same tier); one wearing a retired court (or a
--    built one) goes back to their practice kit's court, and a retired team's name color, ring or banner comes off.
-- 6. Everyone affected gets a bell notification saying what happened and what came back.
--
-- Run AFTER the deploy (the old code still sells the retired courts and teams). Recorded in one_time_updates: runs
-- once. Check first (read-only):
--   select id, purchased_cosmetics from public.profiles
--   where exists (select 1 from unnest(purchased_cosmetics) i
--     where i ~ '^court:(set-|court-|mix-)' or i ~ '^(color|ring|header|court):(VAN|WSB|BUF|CIN|KEN|SYR|STL|VIR)(@|$)');

begin;

do $$
declare
  carried constant jsonb := '{"set-inferno":"inferno","set-sunset":"sunset","set-neon":"neon","set-aurora":"aurora",
    "set-dynasty":"dynasty","set-prism":"prism","set-glacier":"glacier","set-meadow":"citrus"}';
  premium_quarter constant int[] := array[2500, 3750, 6250, 12500, 25000];
  story_price constant int[] := array[10000, 15000, 25000, 50000, 100000];
  team_price constant int[] := array[2500, 3750, 5000, 6250, 7500];
  steps constant int[] := array[1, 2, 4, 10, 20];
  mix_price constant jsonb := '{"solid":1000,"fade":1000,"stripes":1500,"checker":1500}';
  stories constant text[] := array['ring-season', 'usa', 'theme-park', 'rucker', 'heat-check', 'all-star', 'gold',
    'midnight', 'hall-of-fame', 'finals', 'blacktop', 'marble'];
  retro constant text := 'VAN|WSB|BUF|CIN|KEN|SYR|STL|VIR';
  -- A worn court that's retired: a set's, a Colors one, a built one, a story's or a retired team's.
  retired_court text;
  p record;
  item text;
  m text[];
  slot text;
  item_key text;
  tier int;
  target text;
  kept text[];
  refund int;
  moved boolean;
  style jsonb;
  worn text;
  pair text[];
  new_avatar text;
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-27-courts-redone') then
    raise notice 'already done';
    return;
  end if;

  retired_court := '^(set-|court-|mix-)|^(' || array_to_string(stories, '|') || '|' || retro || ')$';

  for p in
    select id, purchased_cosmetics, avatar_url from public.profiles
    where exists (
        select 1 from unnest(purchased_cosmetics) i
        where i ~ ('^court:(set-[a-z]+|court-[a-z]+|mix-[a-z0-9]+|' || array_to_string(stories, '|') || ')(@[2-5])?$')
           or i ~ ('^(color|ring|header|court):(' || retro || ')(@[2-5])?$')
      )
      or (
        avatar_url like 'style:%'
        and (
          (substr(avatar_url, 7)::jsonb ->> 'k') ~ retired_court
          or (substr(avatar_url, 7)::jsonb ->> 'c') ~ ('^(' || retro || ')$')
          or (substr(avatar_url, 7)::jsonb ->> 'r') ~ ('^(' || retro || ')$')
          or (substr(avatar_url, 7)::jsonb ->> 'h') ~ ('^(' || retro || ')$')
        )
      )
  loop
    kept := '{}';
    refund := 0;
    moved := false;
    foreach item in array p.purchased_cosmetics loop
      m := regexp_match(item, '^(color|ring|header|court):([A-Za-z0-9-]+)(?:@([2-5]))?$');
      if m is null then
        kept := kept || item;
        continue;
      end if;
      slot := m[1];
      item_key := m[2];
      tier := coalesce(m[3]::int, 1);
      if item_key ~ ('^(' || retro || ')$') then
        refund := refund + case when slot = 'court' then 2500 * steps[tier] else team_price[tier] end;
      elsif slot <> 'court' then
        kept := kept || item;
      elsif carried ? item_key then
        target := 'court:' || (carried ->> item_key) || case when tier = 1 then '' else '@' || tier end;
        if target = any (p.purchased_cosmetics) or target = any (kept) then
          refund := refund + premium_quarter[tier];
        else
          kept := kept || target;
          moved := true;
        end if;
      elsif item_key like 'set-%' then
        refund := refund + premium_quarter[tier];
      elsif item_key like 'court-%' then
        refund := refund + 500 * steps[tier];
      elsif item_key like 'mix-%' and mix_price ? substr(item_key, 5) then
        refund := refund + (mix_price ->> substr(item_key, 5))::int * steps[tier];
      elsif item_key = any (stories) then
        refund := refund + story_price[tier];
      else
        kept := kept || item;
      end if;
    end loop;

    -- What they wear: a carried-over set court becomes its Premium court; anything retired (or built) comes off.
    new_avatar := p.avatar_url;
    if p.avatar_url like 'style:%' then
      style := substr(p.avatar_url, 7)::jsonb;
      worn := style ->> 'k';
      if carried ? worn then
        style := jsonb_set(style, '{k}', to_jsonb(carried ->> worn));
      elsif worn ~ retired_court then
        style := style - 'k' - 'kt';
      end if;
      foreach pair slice 1 in array array[['c', 'ct'], ['r', 'rt'], ['h', 'ht']] loop
        if (style ->> pair[1]) ~ ('^(' || retro || ')$') then
          style := style - pair[1] - pair[2];
        end if;
      end loop;
      if style::text <> substr(p.avatar_url, 7)::jsonb::text then
        new_avatar := 'style:' || style::text;
      end if;
    end if;

    update public.profiles
    set purchased_cosmetics = kept, coins = coins + refund, avatar_url = new_avatar
    where id = p.id;

    insert into public.in_app_notifications (user_id, type, title, body, link)
    values (
      p.id,
      'coins',
      'Courts were redone',
      case
        when refund > 0 and moved then
          'Courts now match the name colors, rings and banners. Your set courts became their Premium courts, at the '
          || 'same tier, and the retired ones were refunded: ' || to_char(refund, 'FM999,999,999') || ' coins.'
        when refund > 0 then
          'Courts now match the name colors, rings and banners, and some courts and teams were retired. We refunded '
          || to_char(refund, 'FM999,999,999') || ' coins.'
        when moved then
          'Courts now match the name colors, rings and banners. Your set courts became their Premium courts, at the '
          || 'same tier.'
        else
          'Courts now match the name colors, rings and banners, and some courts and teams were retired. What you '
          || 'wore from them is back to your practice kit''s.'
      end,
      '/profile'
    );
  end loop;

  insert into public.one_time_updates (id) values ('2026-12-27-courts-redone');
end $$;

commit;
