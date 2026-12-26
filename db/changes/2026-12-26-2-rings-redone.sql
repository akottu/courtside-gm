-- One-time data update (no schema change): rings were redone to match the name colors (src/domain/progression/ringStyles.ts).
--
-- 1. The 72 Colors rings (nine color families in eight finishes) are gone; the Colors tab is now the twelve solids
--    the names have. Each owner gets their family's solid ring at the same tiers, and back what they paid over the
--    solid's price (old tiers: a solid finish 500, 1,000, 2,000, 5,000, 10,000; any other finish 1,000, 2,000,
--    4,000, 10,000, 20,000; a solid ring's now 1,000, 1,500, 2,000, 2,500, 3,000). Already owning that solid tier
--    (from another ring of the same family): all of it back.
--      red -> HOTRED, orange -> TANGERINE, yellow -> LEMON, green -> TOXIC, turquoise -> SPLASH, blue -> DEEPBLUE,
--      purple -> VIOLET, pink -> DEVOTION, silver -> SILVER
--    Rings kept their old ids when the finishes came in (cherry is red metallic): those are listed by family below.
-- 2. Eight Premium rings are retired (the Premium rings are now the sixteen Premium name gradients): spirit,
--    lightning, dusk, lagoon, voltage, nebula, eclipse, championship. Each came as a quarter of its Premium set (one
--    price for the name, ring, banner and court when bought), so each owned tier gives back a quarter of that tier's
--    set price (2,500, 3,750, 6,250, 12,500, 25,000). The set's banner and court stay.
-- 3. A GM wearing a retired Colors ring now wears its solid (same tier); one wearing a retired Premium ring goes back
--    to their practice kit's ring.
-- 4. Everyone affected gets a bell notification saying what happened and what came back.
--
-- Every other ring keeps its id (the kits', the 40 teams', and the Premium rings inferno, glacier, aurora, sunset,
-- dynasty, citrus, neon and prism, which now wear their name's gradient), so owned tiers carry over as they are.
--
-- Run AFTER the deploy (the old code still sells the retired rings). Recorded in one_time_updates: runs once.
-- Check first (read-only):
--   select id, purchased_cosmetics from public.profiles
--   where exists (select 1 from unnest(purchased_cosmetics) i
--     where i ~ '^ring:([a-z]+-(solid|pastel|deep|metallic|split|swirl|faceted|double)|cherry|ruby|bronze|amber|mint|jade|toxic|ice|ocean|sapphire|lavender|amethyst|rose_gold|coral|slate|silver|spirit|lightning|dusk|lagoon|voltage|nebula|eclipse|championship)(@[2-5])?$');

begin;

do $$
declare
  -- The families' solids, and the rings that kept their ids from before the finishes (with their finish).
  solid_of constant jsonb := '{"red":"HOTRED","orange":"TANGERINE","yellow":"LEMON","green":"TOXIC",
    "turquoise":"SPLASH","blue":"DEEPBLUE","purple":"VIOLET","pink":"DEVOTION","silver":"SILVER"}';
  kept_ids constant jsonb := '{"cherry":"red-metallic","ruby":"red-deep","bronze":"orange-metallic",
    "amber":"orange-swirl","mint":"green-pastel","jade":"green-deep","toxic":"green-swirl","ice":"blue-pastel",
    "ocean":"blue-deep","sapphire":"blue-metallic","lavender":"purple-pastel","amethyst":"purple-metallic",
    "rose_gold":"pink-metallic","coral":"pink-swirl","slate":"silver-deep","silver":"silver-metallic"}';
  retired_premium constant text[] := array['spirit', 'lightning', 'dusk', 'lagoon', 'voltage', 'nebula', 'eclipse',
    'championship'];
  old_solid constant int[] := array[500, 1000, 2000, 5000, 10000];
  old_finish constant int[] := array[1000, 2000, 4000, 10000, 20000];
  new_solid constant int[] := array[1000, 1500, 2000, 2500, 3000];
  premium_quarter constant int[] := array[2500, 3750, 6250, 12500, 25000];
  colors_ring constant text :=
    '^([a-z]+)-(solid|pastel|deep|metallic|split|swirl|faceted|double)$';
  p record;
  item text;
  m text[];
  item_key text;
  slot text;
  slot_m text[];
  tier int;
  paid int;
  target text;
  kept text[];
  refund int;
  moved boolean;
  style jsonb;
  worn text;
  worn_slot text;
  new_avatar text;
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-26-rings-redone') then
    raise notice 'already done';
    return;
  end if;

  for p in
    select id, purchased_cosmetics, avatar_url from public.profiles
    where exists (
        select 1 from unnest(purchased_cosmetics) i, regexp_match(i, '^ring:([A-Za-z_-]+)(?:@[2-5])?$') r
        where kept_ids ? r[1] or r[1] ~ colors_ring or r[1] = any (retired_premium)
      )
       or (avatar_url like 'style:%' and (
         kept_ids ? (substr(avatar_url, 7)::jsonb ->> 'r')
         or (substr(avatar_url, 7)::jsonb ->> 'r') ~ colors_ring
         or (substr(avatar_url, 7)::jsonb ->> 'r') = any (retired_premium)))
  loop
    kept := '{}';
    refund := 0;
    moved := false;
    foreach item in array p.purchased_cosmetics loop
      m := regexp_match(item, '^ring:([A-Za-z_-]+)(?:@([2-5]))?$');
      if m is null then
        kept := kept || item;
        continue;
      end if;
      item_key := m[1];
      tier := coalesce(m[2]::int, 1);
      slot := coalesce(kept_ids ->> item_key, item_key);
      slot_m := regexp_match(slot, colors_ring);
      if slot_m is not null and solid_of ? slot_m[1] then
        moved := true;
        paid := case when slot_m[2] = 'solid' then old_solid[tier] else old_finish[tier] end;
        target := 'ring:' || (solid_of ->> slot_m[1]) || case when tier = 1 then '' else '@' || tier end;
        if target = any (p.purchased_cosmetics) or target = any (kept) then
          refund := refund + paid;
        else
          kept := kept || target;
          refund := refund + greatest(paid - new_solid[tier], 0);
        end if;
      elsif item_key = any (retired_premium) then
        refund := refund + premium_quarter[tier];
      else
        kept := kept || item;
      end if;
    end loop;

    -- What they wear: a retired Colors ring becomes its solid; a retired Premium ring comes off (the kit's shows).
    new_avatar := p.avatar_url;
    if p.avatar_url like 'style:%' then
      style := substr(p.avatar_url, 7)::jsonb;
      worn := style ->> 'r';
      worn_slot := coalesce(kept_ids ->> worn, worn);
      if worn_slot ~ colors_ring and solid_of ? (regexp_match(worn_slot, colors_ring))[1] then
        style := jsonb_set(style, '{r}', to_jsonb(solid_of ->> (regexp_match(worn_slot, colors_ring))[1]));
        new_avatar := 'style:' || style::text;
      elsif worn = any (retired_premium) then
        style := style - 'r' - 'rt';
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
      'Rings were redone',
      case
        when refund > 0 and moved then
          'Rings now match the name colors. Yours moved to the matching solid ring, at the same tier, and we refunded '
          || to_char(refund, 'FM999,999,999') || ' coins.'
        when refund > 0 then
          'Rings now match the name colors, and some Premium rings were retired. We refunded '
          || to_char(refund, 'FM999,999,999') || ' coins.'
        else
          'Rings now match the name colors. Yours moved to the matching solid ring, at the same tier.'
      end,
      '/profile'
    );
  end loop;

  insert into public.one_time_updates (id) values ('2026-12-26-rings-redone');
end $$;

commit;
