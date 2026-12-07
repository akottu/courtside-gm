-- Read the Room is now drafted one player at a time (each player to the middle
-- bid, every bid shown before the next one), so its CPU levels are rated again
-- from the seven levels playing it that way (scripts/cpu/fit-ratings.ts
-- read-the-room; Legend at 2100; levels that came out within the fit's noise
-- in the wrong order pooled, 25 apart). Wins and losses are kept.
--
-- Run AFTER the deploy (the CPUs play the new way from the deploy on), and
-- after 2026-12-06-4-cpu-styles.sql. Safe to run again.

begin;

insert into public.cpu_ratings (mode, tier, rating)
values
  ('read-the-room', 'rookie', 983),
  ('read-the-room', 'pro', 1008),
  ('read-the-room', 'starter', 1033),
  ('read-the-room', 'all-star', 1206),
  ('read-the-room', 'superstar', 1583),
  ('read-the-room', 'hall-of-fame', 1815),
  ('read-the-room', 'legend', 2100)
on conflict (mode, tier) do update set rating = excluded.rating, updated_at = now();

commit;
