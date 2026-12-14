-- A Premium set is bought as one (src/domain/progression/lockerSlots purchasePieces): buying any of its four
-- pieces (name color, ring, banner, court) gets all four, at that tier. Whoever already owns a piece of a set
-- gets the rest of it, at the highest tier they own of any piece (and every tier below, as buying them would).
--
-- Run BEFORE or AFTER the deploy: either way nobody loses anything, and the new code expects every piece of a
-- set to be owned together. The pieces below are PREMIUM_SETS (src/domain/progression/premiumCosmetics.ts).
--
-- Before running (read-only):
--   select id, purchased_cosmetics from public.profiles
--   where exists (select 1 from unnest(purchased_cosmetics) c
--                 where c ~ '^(color|ring|header|court):' and regexp_replace(c, '@[2-5]$', '') in (<the pieces below>));

begin;

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-13-premium-set-bundles') then
    raise notice 'already done';
    return;
  end if;

  with sets (set_key, piece) as (
    values
      ('spirit', 'color:spirit'),
      ('spirit', 'ring:spirit'),
      ('spirit', 'header:set-spirit'),
      ('spirit', 'court:set-spirit'),
      ('inferno', 'color:inferno'),
      ('inferno', 'ring:inferno'),
      ('inferno', 'header:set-inferno'),
      ('inferno', 'court:set-inferno'),
      ('lightning', 'color:lightning'),
      ('lightning', 'ring:lightning'),
      ('lightning', 'header:set-lightning'),
      ('lightning', 'court:set-lightning'),
      ('meadow', 'color:meadow'),
      ('meadow', 'ring:citrus'),
      ('meadow', 'header:set-meadow'),
      ('meadow', 'court:set-meadow'),
      ('dusk', 'color:dusk'),
      ('dusk', 'ring:dusk'),
      ('dusk', 'header:set-dusk'),
      ('dusk', 'court:set-dusk'),
      ('lagoon', 'color:lagoon'),
      ('lagoon', 'ring:lagoon'),
      ('lagoon', 'header:set-lagoon'),
      ('lagoon', 'court:set-lagoon'),
      ('voltage', 'color:voltage'),
      ('voltage', 'ring:voltage'),
      ('voltage', 'header:set-voltage'),
      ('voltage', 'court:set-voltage'),
      ('aurora', 'color:AURORA'),
      ('aurora', 'ring:aurora'),
      ('aurora', 'header:set-aurora'),
      ('aurora', 'court:set-aurora'),
      ('neon', 'color:neon'),
      ('neon', 'ring:neon'),
      ('neon', 'header:set-neon'),
      ('neon', 'court:set-neon'),
      ('nebula', 'color:nebula'),
      ('nebula', 'ring:nebula'),
      ('nebula', 'header:set-nebula'),
      ('nebula', 'court:set-nebula'),
      ('prism', 'color:PRISM'),
      ('prism', 'ring:prism'),
      ('prism', 'header:set-prism'),
      ('prism', 'court:set-prism'),
      ('dynasty', 'color:dynasty'),
      ('dynasty', 'ring:dynasty'),
      ('dynasty', 'header:set-dynasty'),
      ('dynasty', 'court:set-dynasty'),
      ('sunset', 'color:SUNSET'),
      ('sunset', 'ring:sunset'),
      ('sunset', 'header:set-sunset'),
      ('sunset', 'court:set-sunset'),
      ('glacier', 'color:glacier'),
      ('glacier', 'ring:glacier'),
      ('glacier', 'header:set-glacier'),
      ('glacier', 'court:set-glacier'),
      ('eclipse', 'color:eclipse'),
      ('eclipse', 'ring:eclipse'),
      ('eclipse', 'header:set-eclipse'),
      ('eclipse', 'court:set-eclipse'),
      ('gold', 'color:GOLD'),
      ('gold', 'ring:championship'),
      ('gold', 'header:set-gold'),
      ('gold', 'court:set-gold')
  ),
  -- Each player's highest tier of any piece of each set they own a piece of.
  tops as (
    select p.id, s.set_key, max(coalesce(substring(c from '@([2-5])$')::int, 1)) as top
    from public.profiles p
    cross join unnest(p.purchased_cosmetics) c
    join sets s on s.piece = regexp_replace(c, '@[2-5]$', '')
    group by p.id, s.set_key
  ),
  -- Every piece of those sets, at every tier up to that one.
  due as (
    select t.id, s.piece || case when tier = 1 then '' else '@' || tier end as item
    from tops t
    join sets s using (set_key)
    cross join generate_series(1, t.top) tier
  )
  update public.profiles p
  set purchased_cosmetics = p.purchased_cosmetics || array(
    select d.item from due d where d.id = p.id and not (d.item = any (p.purchased_cosmetics)) order by d.item
  )
  where exists (select 1 from due d where d.id = p.id and not (d.item = any (p.purchased_cosmetics)));

  insert into public.one_time_updates (id) values ('2026-12-13-premium-set-bundles');
end
$$;

commit;
