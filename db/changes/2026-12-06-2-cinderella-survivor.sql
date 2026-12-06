-- Cinderella and Survivor: two new solo runs, each round saved as a game
-- under its own mode (rated as the "cinderella" and "survivor" ratings).
--
-- Run BEFORE the deploy: the new pages save games under these modes, and the
-- save fails until the check allows them.

begin;

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games add constraint games_mode_valid check (mode in (
  'cpu', 'pvp_async', 'pvp_live',
  'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost',
  'xfactor', 'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill',
  'open-book', 'luxury-tax', 'steal', 'bidding-war', 'read-the-room', 'tag-team', 'cinderella', 'survivor'
));

commit;
