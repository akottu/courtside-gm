-- The Premium sets (src/domain/progression/premiumCosmetics.ts PREMIUM_SETS): the fire rings Flame, Magma and
-- Solar fold into the Inferno set's ring. Whoever owned one owns the Inferno ring instead (at the same tiers),
-- and one worn is worn as Inferno.
--
-- Run BEFORE the deploy: the Inferno ring exists in the code on both sides, and the new code no longer knows
-- Flame, Magma or Solar.
--
-- Before running (read-only):
--   select id, purchased_cosmetics from public.profiles
--   where exists (select 1 from unnest(purchased_cosmetics) c where c ~ '^ring:(flame|magma|solar)(@[2-5])?$');

begin;

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-13-premium-sets') then
    raise notice 'already done';
    return;
  end if;

  -- Each owned fire ring (and its tiers) becomes the Inferno ring at the same tier, once.
  update public.profiles p
  set purchased_cosmetics = array(
    select distinct on (x) x
    from unnest(
      array(
        select regexp_replace(c, '^ring:(flame|magma|solar)', 'ring:inferno')
        from unnest(p.purchased_cosmetics) c
      )
    ) x
  )
  where exists (select 1 from unnest(p.purchased_cosmetics) c where c ~ '^ring:(flame|magma|solar)(@[2-5])?$');

  -- A fire ring worn is worn as the Inferno ring.
  update public.profiles p
  set avatar_url = 'style:' || jsonb_set(substr(p.avatar_url, 7)::jsonb, '{r}', '"inferno"')::text
  where p.avatar_url like 'style:%'
    and (case when p.avatar_url like 'style:%' then substr(p.avatar_url, 7)::jsonb ->> 'r' end)
      in ('flame', 'magma', 'solar');

  insert into public.one_time_updates (id) values ('2026-12-13-premium-sets');
end
$$;

commit;
