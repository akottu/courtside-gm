-- Bidding War is played head-to-head too (live only, like Falling Price):
-- it can be a match's mode.
--
-- Run BEFORE the deploy: the new code creates Bidding War matches.

begin;

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'second-price', 'package-deal', 'downhill', 'falling-price', 'open-book', 'luxury-tax', 'steal',
    'bidding-war'
  )
);

commit;
