-- Locker Room replaces Mulligan. This lets Locker Room games be saved
-- (games_mode_valid) and played head-to-head (matches_mode_valid), and gives
-- its CPU levels a starting rating (each level's target, Rookie 300 to Legend
-- 2100). 'mulligan' stays allowed, so games and matches already made in it
-- keep their mode. Anyone who owned Mulligan owns Locker Room
-- (src/domain/progression/modeUnlocks REPLACED_MODES): nothing to copy here.
--
-- Run BEFORE the deploy, after 2026-12-20-1-give-and-take.sql: Locker Room's
-- page saves games in its mode, and the bots start playing it.

begin;

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games add constraint games_mode_valid check (mode in (
  'cpu', 'pvp_async', 'pvp_live', 'group',
  'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost',
  'xfactor', 'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill',
  'open-book', 'luxury-tax', 'steal', 'bidding-war', 'read-the-room', 'tag-team', 'cinderella', 'survivor',
  'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market', 'franchise-tag', 'pick-auction',
  'give-and-take', 'locker-room'
));

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'second-price', 'package-deal', 'downhill', 'falling-price', 'open-book', 'luxury-tax', 'steal',
    'bidding-war', 'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market', 'franchise-tag',
    'pick-auction', 'give-and-take', 'locker-room'
  )
);

insert into public.cpu_ratings (mode, tier, rating)
select 'locker-room', t.tier, t.rating
from (values
  ('rookie', 300), ('pro', 600), ('starter', 900), ('all-star', 1200),
  ('superstar', 1500), ('hall-of-fame', 1800), ('legend', 2100)
) as t(tier, rating)
on conflict (mode, tier) do nothing;

commit;
