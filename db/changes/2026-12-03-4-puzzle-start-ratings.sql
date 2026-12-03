-- Perfect Team puzzles' first ratings now come from the seven CPU levels
-- solving them. Drops the ratings stored for puzzles nobody has played yet
-- (on 2026-12-03: 46), so they're rated again the new way when next offered.
-- Played puzzles keep theirs.
--
-- Run AFTER the deploy (the old code would store old-style ratings again).

begin;

delete from public.puzzle_ratings where plays = 0;

commit;
