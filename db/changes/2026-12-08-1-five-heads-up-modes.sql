-- Five new heads-up modes: One-Man Show, Snake Draft, Mulligan, You Cut I
-- Choose and Stock Market. They ship one at a time; this lets all five save
-- games (games_mode_valid) and be played head-to-head (matches_mode_valid),
-- and gives each one's CPU levels a starting rating: Standard's current ones,
-- until each mode's own arena tuning.
--
-- Run BEFORE the deploy: One-Man Show's page saves games in its mode, and the
-- bots start playing it.

begin;

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games add constraint games_mode_valid check (mode in (
  'cpu', 'pvp_async', 'pvp_live',
  'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost',
  'xfactor', 'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill',
  'open-book', 'luxury-tax', 'steal', 'bidding-war', 'read-the-room', 'tag-team', 'cinderella', 'survivor',
  'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market'
));

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'second-price', 'package-deal', 'downhill', 'falling-price', 'open-book', 'luxury-tax', 'steal',
    'bidding-war', 'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market'
  )
);

-- Each level's starting rating in the five new modes: Standard's (Dec 8 2026).
insert into public.cpu_ratings (mode, tier, rating)
select m.mode, t.tier, t.rating
from (values ('one-man-show'), ('snake-draft'), ('mulligan'), ('cut-and-choose'), ('stock-market')) as m(mode)
cross join (values
  ('rookie', 614), ('pro', 1162), ('starter', 1351), ('all-star', 1624),
  ('superstar', 1846), ('hall-of-fame', 2018), ('legend', 2089)
) as t(tier, rating)
on conflict (mode, tier) do nothing;

commit;
