-- One-time data update (no schema change): banners were redone to match the name colors and rings
-- (src/domain/progression/bannerStyles.ts): 12 solids, 40 teams and 16 Premium gradients, every one just bought.
--
-- 1. The Premium sets' banners are gone (a set is its court now). A set whose name is one of the Premium gradients
--    carries over to that banner at the same tiers: set-inferno -> inferno, set-sunset -> sunset, set-neon -> neon,
--    set-aurora -> aurora, set-dynasty -> dynasty, set-prism -> prism, set-glacier -> glacier, set-meadow -> citrus.
--    Already owning that banner's tier: a quarter of that tier's set price back instead.
-- 2. The other eight set banners (spirit, lightning, dusk, lagoon, voltage, nebula, eclipse, gold) are retired. Each
--    came as a quarter of its Premium set (one price for the name, ring, banner and court when bought), so each
--    owned tier gives back a quarter of that tier's set price (2,500, 3,750, 6,250, 12,500, 25,000). The court stays.
-- 3. The ten Colors banners (band-red ... band-black), the four styles to build banners in (mix-fade, mix-blend,
--    mix-blend3, mix-stripes) and the four Drift banners (band-lava, band-dusk, band-lagoon, band-meadow) are
--    retired too; nobody owned one when this was written, but any found give back what they cost (a Colors banner
--    500, 1,000, 2,000, 5,000, 10,000 a tier; a style its price times 1, 2, 4, 10, 20; a Drift 10,000, 15,000,
--    25,000, 50,000, 100,000). The four scene banners' ids (aurora, sunset, arena, spotlight) aren't touched: two
--    are Premium gradients' ids now, and nobody owned a scene banner (checked before running).
-- 4. A GM wearing a carried-over set banner now wears its Premium banner (same tier); one wearing a retired banner
--    (or a built one) goes back to their practice kit's banner.
-- 5. Everyone affected gets a bell notification saying what happened and what came back.
--
-- Run AFTER the deploy (the old code still sells the retired banners). Recorded in one_time_updates: runs once.
-- Check first (read-only):
--   select id, purchased_cosmetics from public.profiles
--   where exists (select 1 from unnest(purchased_cosmetics) i where i ~ '^header:(set-|band-|mix-)');

begin;

do $$
declare
  carried constant jsonb := '{"set-inferno":"inferno","set-sunset":"sunset","set-neon":"neon","set-aurora":"aurora",
    "set-dynasty":"dynasty","set-prism":"prism","set-glacier":"glacier","set-meadow":"citrus"}';
  premium_quarter constant int[] := array[2500, 3750, 6250, 12500, 25000];
  solid_price constant int[] := array[500, 1000, 2000, 5000, 10000];
  drift_price constant int[] := array[10000, 15000, 25000, 50000, 100000];
  steps constant int[] := array[1, 2, 4, 10, 20];
  mix_price constant jsonb := '{"fade":1000,"blend":1000,"blend3":1500,"stripes":2500}';
  drifts constant text[] := array['band-lava', 'band-dusk', 'band-lagoon', 'band-meadow'];
  p record;
  item text;
  m text[];
  item_key text;
  tier int;
  target text;
  kept text[];
  refund int;
  moved boolean;
  style jsonb;
  worn text;
  new_avatar text;
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-26-banners-redone') then
    raise notice 'already done';
    return;
  end if;

  for p in
    select id, purchased_cosmetics, avatar_url from public.profiles
    where exists (select 1 from unnest(purchased_cosmetics) i where i ~ '^header:(set-|band-|mix-)')
       or (avatar_url like 'style:%' and (substr(avatar_url, 7)::jsonb ->> 'h') ~ '^(set-|band-|mix-)')
  loop
    kept := '{}';
    refund := 0;
    moved := false;
    foreach item in array p.purchased_cosmetics loop
      m := regexp_match(item, '^header:((?:set|band|mix)-[a-z0-9]+)(?:@([2-5]))?$');
      if m is null then
        kept := kept || item;
        continue;
      end if;
      item_key := m[1];
      tier := coalesce(m[2]::int, 1);
      if carried ? item_key then
        target := 'header:' || (carried ->> item_key) || case when tier = 1 then '' else '@' || tier end;
        if target = any (p.purchased_cosmetics) or target = any (kept) then
          refund := refund + premium_quarter[tier];
        else
          kept := kept || target;
          moved := true;
        end if;
      elsif item_key like 'set-%' then
        refund := refund + premium_quarter[tier];
      elsif item_key = any (drifts) then
        refund := refund + drift_price[tier];
      elsif item_key like 'band-%' then
        refund := refund + solid_price[tier];
      elsif mix_price ? substr(item_key, 5) then
        refund := refund + (mix_price ->> substr(item_key, 5))::int * steps[tier];
      else
        kept := kept || item;
      end if;
    end loop;

    -- What they wear: a carried-over set banner becomes its Premium banner; anything retired (or built) comes off.
    new_avatar := p.avatar_url;
    if p.avatar_url like 'style:%' then
      style := substr(p.avatar_url, 7)::jsonb;
      worn := style ->> 'h';
      if carried ? worn then
        style := jsonb_set(style, '{h}', to_jsonb(carried ->> worn));
        new_avatar := 'style:' || style::text;
      elsif worn ~ '^(set-|band-|mix-)' then
        style := style - 'h' - 'ht';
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
      'Banners were redone',
      case
        when refund > 0 and moved then
          'Banners now match the name colors and rings. Your set banners became their Premium banners, at the same '
          || 'tier, and the retired ones were refunded: ' || to_char(refund, 'FM999,999,999') || ' coins.'
        when refund > 0 then
          'Banners now match the name colors and rings, and some were retired. We refunded '
          || to_char(refund, 'FM999,999,999') || ' coins.'
        else
          'Banners now match the name colors and rings. Your set banners became their Premium banners, at the same tier.'
      end,
      '/profile'
    );
  end loop;

  insert into public.one_time_updates (id) values ('2026-12-26-banners-redone');
end $$;

commit;
