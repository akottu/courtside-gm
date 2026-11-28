-- Playoff Run ratings for the seven CPU GMs (solo Playoff Run against CPUs).
-- Each series you play in a run is a rated game against that GM's level; these
-- are the levels' starting Playoff Run ratings, from 150 simulated 8-GM drafts
-- (scripts/playoff-run-ratings.ts). In an 8-GM draft the bottom four levels
-- play about the same, so they start close together. They move from here.
insert into public.cpu_ratings (mode, tier, rating, wins, losses) values
  ('playoff-run', 'rookie', 880, 0, 0),
  ('playoff-run', 'pro', 900, 0, 0),
  ('playoff-run', 'starter', 920, 0, 0),
  ('playoff-run', 'all-star', 940, 0, 0),
  ('playoff-run', 'superstar', 1270, 0, 0),
  ('playoff-run', 'hall-of-fame', 1520, 0, 0),
  ('playoff-run', 'legend', 2060, 0, 0)
on conflict (mode, tier) do nothing;
