-- Sealed List becomes a group game only (Playoff Run's sealed lists, then a
-- round robin). Its head-to-head and vs-CPU games, ratings and CPU-level
-- ratings go; group Sealed List starts its own ratings under the same id.
-- On 2026-12-03: 35 games, 11 ratings, 7 CPU-level ratings, no matches.
--
-- Run right AFTER the deploy (the old code still makes head-to-head Sealed
-- Lists; until this runs, creating a group Sealed List fails its check).

begin;

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-03-sealed-list-group-only') then
    raise notice 'already done';
    return;
  end if;
  delete from public.games where mode = 'sealed-list';
  delete from public.ratings where format = 'sealed-list';
  delete from public.cpu_ratings where mode = 'sealed-list';
  delete from public.matches where mode = 'sealed-list';
  insert into public.one_time_updates (id) values ('2026-12-03-sealed-list-group-only');
end
$$;

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'second-price', 'package-deal', 'downhill'
  )
);

alter table public.group_matches drop constraint if exists group_matches_mode_valid;
alter table public.group_matches add constraint group_matches_mode_valid
  check (mode in ('playoff-run', 'gauntlet', 'sealed-list'));

commit;
