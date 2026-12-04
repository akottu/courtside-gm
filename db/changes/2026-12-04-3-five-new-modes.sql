-- Five new modes: Open Book, Luxury Tax and Steal (head-to-head and vs the
-- CPU), Bidding War (vs the CPU only) and Read the Room (a group draft where
-- the median bid wins).
--
-- Games in each can be saved (games_mode_valid), the three head-to-head ones
-- can be matches (matches_mode_valid), Read the Room can be a group
-- (group_matches_mode_valid), and each 1v1 mode's CPU levels start at
-- Standard's tuned ratings until their own arena tuning. Read the Room's CPU
-- seats use the starting ratings, as Sealed List's do.
--
-- Run BEFORE the deploy: the new pages save games and create matches and
-- groups in these modes.

begin;

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games add constraint games_mode_valid check (mode in (
  'cpu', 'pvp_async', 'pvp_live',
  'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost',
  'xfactor', 'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill',
  'open-book', 'luxury-tax', 'steal', 'bidding-war', 'read-the-room'
));

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'second-price', 'package-deal', 'downhill', 'falling-price', 'open-book', 'luxury-tax', 'steal'
  )
);

alter table public.group_matches drop constraint if exists group_matches_mode_valid;
alter table public.group_matches add constraint group_matches_mode_valid
  check (mode in ('playoff-run', 'gauntlet', 'sealed-list', 'read-the-room'));

-- Each level's starting rating in the four new 1v1 modes: Standard's tuned numbers.
insert into public.cpu_ratings (mode, tier, rating)
select m.mode, t.tier, t.rating
from (values ('open-book'), ('luxury-tax'), ('steal'), ('bidding-war')) as m(mode)
cross join (values
  ('rookie', 638), ('pro', 762), ('starter', 1247), ('all-star', 1341),
  ('superstar', 1607), ('hall-of-fame', 1783), ('legend', 2100)
) as t(tier, rating)
on conflict (mode, tier) do nothing;

commit;
