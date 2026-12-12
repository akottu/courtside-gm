-- Jerseys go to five tiers: II white, III gold, IV diamond, V prism
-- (src/domain/progression/cosmeticTiers.ts). Tier III used to be the holo
-- rainbow, which is now tier V (prism). So a jersey bought at III keeps its
-- look: it gets IV and V too, and one worn at III is worn at V.
--
-- Run AFTER the deploy: the old code doesn't know tiers IV and V.
--
-- Before running (read-only):
--   select id, purchased_cosmetics from public.profiles
--   where exists (select 1 from unnest(purchased_cosmetics) c where c ~ '^jersey:.+@3$');

begin;

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-12-jersey-prism') then
    raise notice 'already done';
    return;
  end if;

  -- Every jersey owned at III gets IV and V.
  update public.profiles p
  set purchased_cosmetics = p.purchased_cosmetics || array(
    select x
    from unnest(p.purchased_cosmetics) c,
      lateral unnest(array[
        regexp_replace(c, '@3$', '@4'),
        regexp_replace(c, '@3$', '@5')
      ]) x
    where c ~ '^jersey:.+@3$' and not x = any(p.purchased_cosmetics)
  )
  where exists (select 1 from unnest(p.purchased_cosmetics) c where c ~ '^jersey:.+@3$');

  -- A jersey worn at III is worn at V.
  update public.profiles p
  set avatar_url = 'style:' || jsonb_set(substr(p.avatar_url, 7)::jsonb, '{at}', '5')::text
  where p.avatar_url like 'style:%'
    and (case when p.avatar_url like 'style:%' then substr(p.avatar_url, 7)::jsonb ->> 'at' end) = '3';

  insert into public.one_time_updates (id) values ('2026-12-12-jersey-prism');
end $$;

commit;
