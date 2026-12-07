-- Read the Room now ends in a playoff bracket (as Playoff Run does) rather
-- than a round robin, so its CPU levels are rated again from the seven
-- levels playing it that way (scripts/cpu/fit-ratings.ts read-the-room;
-- Legend at 2100; levels within the fit's noise in the wrong order pooled).
-- Wins and losses are kept.
--
-- Run AFTER the deploy. Safe to run again.

begin;

insert into public.cpu_ratings (mode, tier, rating)
values
  ('read-the-room', 'rookie', 1123),
  ('read-the-room', 'pro', 1147),
  ('read-the-room', 'starter', 1147),
  ('read-the-room', 'all-star', 1247),
  ('read-the-room', 'superstar', 1673),
  ('read-the-room', 'hall-of-fame', 1856),
  ('read-the-room', 'legend', 2100)
on conflict (mode, tier) do update set rating = excluded.rating, updated_at = now();

commit;
