-- Give and Take replaces Open Book. This lets Give and Take games be saved
-- (games_mode_valid) and played head-to-head (matches_mode_valid), and gives
-- its CPU levels a starting rating (each level's target, Rookie 300 to Legend
-- 2100, as for every new mode). 'open-book' stays allowed, so games and
-- matches already made in it keep their mode. Anyone who owned Open Book owns
-- Give and Take (src/domain/progression/modeUnlocks REPLACED_MODES): nothing
-- to copy here.
--
-- Run BEFORE the deploy: Give and Take's page saves games in its mode, and the
-- bots start playing it.

begin;

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games add constraint games_mode_valid check (mode in (
  'cpu', 'pvp_async', 'pvp_live', 'group',
  'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost',
  'xfactor', 'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill',
  'open-book', 'luxury-tax', 'steal', 'bidding-war', 'read-the-room', 'tag-team', 'cinderella', 'survivor',
  'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market', 'franchise-tag', 'pick-auction',
  'give-and-take'
));

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'second-price', 'package-deal', 'downhill', 'falling-price', 'open-book', 'luxury-tax', 'steal',
    'bidding-war', 'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market', 'franchise-tag',
    'pick-auction', 'give-and-take'
  )
);

insert into public.cpu_ratings (mode, tier, rating)
select 'give-and-take', t.tier, t.rating
from (values
  ('rookie', 300), ('pro', 600), ('starter', 900), ('all-star', 1200),
  ('superstar', 1500), ('hall-of-fame', 1800), ('legend', 2100)
) as t(tier, rating)
on conflict (mode, tier) do nothing;

commit;
