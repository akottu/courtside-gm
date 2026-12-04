-- get_my_profile(): the signed-in player's own whole profile row. The browser reads
-- its coins, purchases, unlocks, streak and email setting through it from now on.
--
-- Run BEFORE the deploy: the new code calls it. It changes nothing the old code uses.
-- 2026-12-04-5-public-reads.sql then runs after the deploy.

begin;

create or replace function public.get_my_profile()
returns setof public.profiles
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.profiles where id = auth.uid();
$$;
revoke all on function public.get_my_profile() from public, anon, authenticated;
grant execute on function public.get_my_profile() to authenticated;

commit;
