-- Playoff Run is played against CPUs only now (Sealed List is the group draft
-- with friends). Cancels the group Playoff Runs still waiting for players
-- (on 2026-12-03: 9, 4 of them Online lobbies). Ones already started play out.
--
-- Run AFTER the deploy (the old code opens new Playoff Run lobbies).

begin;

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-03-playoff-run-solo-only') then
    raise notice 'already done';
    return;
  end if;
  update public.group_matches
  set status = 'cancelled'
  where coalesce(mode, 'playoff-run') = 'playoff-run' and status = 'waiting';
  insert into public.one_time_updates (id) values ('2026-12-03-playoff-run-solo-only');
end
$$;

commit;
