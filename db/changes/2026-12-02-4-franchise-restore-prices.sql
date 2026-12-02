-- Franchise of the Month: put back what each team paid for its players.
--
-- A claim re-stamped every player signed before seasons were stored
-- (db/changes/2026-12-02-2) with that claim's price and time. Team money
-- (franchise_teams.spent) was never wrong; only each roster line's `paid` and
-- `at`. The real price and time of each signing are on its lot
-- (franchise_lots.price_paid, claimed_at), so this copies them back.
--
-- Run after the deploy (the old code would re-stamp them again).
-- Check first: 5 lines on 2 teams on 2026-12-02, all in month 2026-12.
--   select t.user_id, l->>'player_id', l->>'paid', fl.price_paid
--   from public.franchise_teams t, jsonb_array_elements(t.roster) l
--   join public.franchise_lots fl on fl.month = t.month and fl.claimed_by = t.user_id
--     and fl.player_id = (l->>'player_id')::int
--   where t.month = '2026-12' and fl.price_paid <> (l->>'paid')::int;

begin;

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-02-franchise-restore-prices') then
    raise notice 'already done';
    return;
  end if;

  update public.franchise_teams t
  set roster = fixed.roster
  from (
    select t2.month, t2.user_id,
      jsonb_agg(
        case when lot.price_paid is null then l.line
          else l.line || jsonb_build_object('paid', lot.price_paid, 'at', to_jsonb(lot.claimed_at))
        end
        order by l.ord
      ) as roster
    from public.franchise_teams t2
    cross join lateral jsonb_array_elements(t2.roster) with ordinality as l(line, ord)
    left join lateral (
      select fl.price_paid, fl.claimed_at
      from public.franchise_lots fl
      where fl.month = t2.month
        and fl.claimed_by = t2.user_id
        and fl.player_id = (l.line->>'player_id')::int
        and fl.price_paid is not null
      order by fl.claimed_at desc
      limit 1
    ) lot on true
    where t2.month = '2026-12'
    group by t2.month, t2.user_id
  ) fixed
  where t.month = fixed.month and t.user_id = fixed.user_id;

  insert into public.one_time_updates (id) values ('2026-12-02-franchise-restore-prices');
end $$;

commit;
