-- One-time data update (no schema change): the first Triple Digits prize went out at 10,000 (the monthly prize)
-- before the first-time prize (COINS.FRANCHISE_CENTURY_FIRST, 100,000) shipped. A GM whose first franchise_century
-- award is that 10,000 gets it raised to 100,000 in the ledger and the 90,000 difference added to their balance.
--
-- Run after the deploy that pays 100,000 the first time. Recorded in one_time_updates, so it runs once.
-- Check first (read-only): one row on 2026-12-17, ref '2026-12', amount 10000.
--   select user_id, ref, amount from public.coin_awards where source = 'franchise_century';

begin;

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-17-century-first-topup') then
    raise notice 'already done';
    return;
  end if;

  with raised as (
    update public.coin_awards ca
    set amount = 100000
    where ca.source = 'franchise_century'
      and ca.amount = 10000
      and not exists (
        select 1 from public.coin_awards earlier
        where earlier.user_id = ca.user_id
          and earlier.source = 'franchise_century'
          and earlier.ref < ca.ref
      )
    returning ca.user_id
  )
  update public.profiles p
  set coins = p.coins + 90000
  from raised
  where p.id = raised.user_id;

  insert into public.one_time_updates (id) values ('2026-12-17-century-first-topup');
end $$;

commit;
