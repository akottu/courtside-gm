-- Falling Price head-to-head (played live): matches may be saved under it.
--
-- Run BEFORE the deploy (the new code creates Falling Price matches).

begin;

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'second-price', 'package-deal', 'downhill', 'falling-price'
  )
);

commit;
