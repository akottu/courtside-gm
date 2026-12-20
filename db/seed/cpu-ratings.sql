-- Each CPU level's rating in each mode, before anyone has played it.
-- Run after db/schema/03-ratings.sql, then db/seed/cpu-ratings-tuned.sql.
-- Only adds missing rows; ratings already moving are left alone.

-- Every head-to-head mode, and solo Gauntlet's rounds, start at the level's target (Rookie 300 … Legend 2100).
insert into public.cpu_ratings (mode, tier, rating)
select m.mode, t.tier, t.rating
from (values
  ('standard'), ('blacktop'), ('full-gm'), ('deficit'), ('mystery'), ('nomination'), ('sunk-cost'),
  ('xfactor'), ('second-price'), ('package-deal'), ('falling-price'), ('downhill'), ('solo-gauntlet'),
  ('open-book'), ('luxury-tax'), ('steal'), ('bidding-war'),
  ('one-man-show'), ('snake-draft'), ('mulligan'), ('cut-and-choose'), ('stock-market'), ('franchise-tag'), ('pick-auction'),
  ('give-and-take'), ('locker-room')
) as m(mode)
cross join (values
  ('rookie', 300), ('pro', 600), ('starter', 900), ('all-star', 1200),
  ('superstar', 1500), ('hall-of-fame', 1800), ('legend', 2100)
) as t(tier, rating)
on conflict (mode, tier) do nothing;

-- Playoff Run: from 150 simulated 8-GM drafts (scripts/cpu/playoff-run-ratings.ts).
-- The bottom four levels play about the same there, so they start close together.
insert into public.cpu_ratings (mode, tier, rating, wins, losses) values
  ('playoff-run', 'rookie', 880, 0, 0),
  ('playoff-run', 'pro', 900, 0, 0),
  ('playoff-run', 'starter', 920, 0, 0),
  ('playoff-run', 'all-star', 940, 0, 0),
  ('playoff-run', 'superstar', 1270, 0, 0),
  ('playoff-run', 'hall-of-fame', 1520, 0, 0),
  ('playoff-run', 'legend', 2060, 0, 0)
on conflict (mode, tier) do nothing;
