-- Remove the made-up Daily Draft and Weekly Challenge wins the nightly
-- backfill used to insert for the bots (rosters of "Player", no draft
-- history, always a win). They padded every bot's vs CPU record and fed the
-- home page's Featured GM. The backfill now has bots play the real draft.
--
-- Run after the deploy (the old code would keep inserting them).
-- Check first: 62 rows on 2026-11-30, all bots (ids starting b01).
--   select count(*) from public.games
--   where user_id::text like 'b01%' and draft_history = '[]'::jsonb and user_roster->0->>'name' = 'Player';

begin;

do $$
begin
  if exists (select 1 from public.one_time_updates where id = '2026-11-30-delete-fake-bot-board-games') then
    raise notice 'already done';
    return;
  end if;

  delete from public.games
  where user_id::text like 'b01%'
    and draft_history = '[]'::jsonb
    and user_roster->0->>'name' = 'Player';

  insert into public.one_time_updates (id) values ('2026-11-30-delete-fake-bot-board-games');
end $$;

commit;
