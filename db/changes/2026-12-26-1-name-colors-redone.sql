-- One-time data update (no schema change): name colors were redone (src/domain/progression/nameColors.ts).
--
-- 1. The eight one-family gradients are gone (gradients are Premium's now). Each owner gets the matching solid at
--    the same tiers, and back what they paid over the solid's price (old gradient tiers cost 1,000, 2,000, 4,000,
--    10,000, 20,000; a solid's now 1,000, 1,500, 2,000, 2,500, 3,000). Already owning that solid tier: all of it back.
--      BLAZE -> HOTRED, COMEBACK -> TANGERINE, SUNBURST -> LEMON, MINT -> TOXIC, FROST -> SPLASH,
--      MIDNIGHT -> DEEPBLUE, ROYAL -> VIOLET, ROSE -> DEVOTION
-- 2. Nine Premium names are retired: spirit, lightning, meadow, dusk, lagoon, voltage, nebula, eclipse, GOLD. Each
--    came as a quarter of its Premium set (one price for the name, ring, banner and court), so each owned tier gives
--    back a quarter of that tier's set price (2,500, 3,750, 6,250, 12,500, 25,000). The ring, banner and court stay.
-- 3. A GM wearing a retired gradient now wears its solid (same tier); one wearing a retired Premium name goes back
--    to their practice kit's name color.
-- 4. Everyone affected gets a bell notification saying what happened and what came back.
--
-- Every other name color keeps its id, so owned tiers carry over as they are.
--
-- Run AFTER the deploy (the old code still sells the retired colors). Recorded in one_time_updates: runs once.
-- Check first (read-only):
--   select id, purchased_cosmetics from public.profiles
--   where exists (select 1 from unnest(purchased_cosmetics) i
--     where i ~ '^color:(BLAZE|COMEBACK|SUNBURST|MINT|FROST|MIDNIGHT|ROYAL|ROSE|spirit|lightning|meadow|dusk|lagoon|voltage|nebula|eclipse|GOLD)(@[2-5])?$');

begin;

do $$
declare
  solid_of constant jsonb := '{"BLAZE":"HOTRED","COMEBACK":"TANGERINE","SUNBURST":"LEMON","MINT":"TOXIC",
    "FROST":"SPLASH","MIDNIGHT":"DEEPBLUE","ROYAL":"VIOLET","ROSE":"DEVOTION"}';
  retired_premium constant text[] := array['spirit', 'lightning', 'meadow', 'dusk', 'lagoon', 'voltage', 'nebula',
    'eclipse', 'GOLD'];
  old_gradient constant int[] := array[1000, 2000, 4000, 10000, 20000];
  new_solid constant int[] := array[1000, 1500, 2000, 2500, 3000];
  premium_quarter constant int[] := array[2500, 3750, 6250, 12500, 25000];
  retired_pattern constant text :=
    '^color:(BLAZE|COMEBACK|SUNBURST|MINT|FROST|MIDNIGHT|ROYAL|ROSE|spirit|lightning|meadow|dusk|lagoon|voltage|nebula|eclipse|GOLD)(@[2-5])?$';
  worn_pattern constant text :=
    '"c":"(BLAZE|COMEBACK|SUNBURST|MINT|FROST|MIDNIGHT|ROYAL|ROSE|spirit|lightning|meadow|dusk|lagoon|voltage|nebula|eclipse|GOLD)"';
  p record;
  item text;
  m text[];
  item_key text;
  tier int;
  target text;
  kept text[];
  refund int;
  style jsonb;
  worn text;
  new_avatar text;
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-26-name-colors-redone') then
    raise notice 'already done';
    return;
  end if;

  for p in
    select id, purchased_cosmetics, avatar_url from public.profiles
    where exists (select 1 from unnest(purchased_cosmetics) i where i ~ retired_pattern)
       or (avatar_url like 'style:%' and avatar_url ~ worn_pattern)
  loop
    kept := '{}';
    refund := 0;
    foreach item in array p.purchased_cosmetics loop
      m := regexp_match(item, '^color:([A-Za-z]+)(?:@([2-5]))?$');
      if m is null then
        kept := kept || item;
        continue;
      end if;
      item_key := m[1];
      tier := coalesce(m[2]::int, 1);
      if solid_of ? item_key then
        target := 'color:' || (solid_of ->> item_key) || case when tier = 1 then '' else '@' || tier end;
        if target = any (p.purchased_cosmetics) or target = any (kept) then
          refund := refund + old_gradient[tier];
        else
          kept := kept || target;
          refund := refund + old_gradient[tier] - new_solid[tier];
        end if;
      elsif item_key = any (retired_premium) then
        refund := refund + premium_quarter[tier];
      else
        kept := kept || item;
      end if;
    end loop;

    -- What they wear: a retired gradient becomes its solid; a retired Premium name comes off (the kit's shows).
    new_avatar := p.avatar_url;
    if p.avatar_url like 'style:%' and p.avatar_url ~ worn_pattern then
      style := substr(p.avatar_url, 7)::jsonb;
      worn := style ->> 'c';
      if solid_of ? worn then
        style := jsonb_set(style, '{c}', to_jsonb(solid_of ->> worn));
      else
        style := style - 'c' - 'ct';
      end if;
      new_avatar := 'style:' || style::text;
    end if;

    update public.profiles
    set purchased_cosmetics = kept, coins = coins + refund, avatar_url = new_avatar
    where id = p.id;

    insert into public.in_app_notifications (user_id, type, title, body, link)
    values (
      p.id,
      'coins',
      'Name colors were redone',
      case
        when refund > 0 then
          'One-color gradients became solids and some Premium names were retired. We moved yours over and refunded '
          || to_char(refund, 'FM999,999,999') || ' coins.'
        else
          'One-color gradients became solids. Yours moved to the matching solid, at the same tier.'
      end,
      '/profile'
    );
  end loop;

  insert into public.one_time_updates (id) values ('2026-12-26-name-colors-redone');
end $$;

commit;
