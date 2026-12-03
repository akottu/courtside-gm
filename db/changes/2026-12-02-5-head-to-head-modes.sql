-- Sealed List, Second Price, Package Deal and Downhill can be played
-- head-to-head (with a friend or online), not just against the CPU.
--
-- Run BEFORE the deploy: until it runs, creating one of these games fails
-- (the old check doesn't know the mode names).

begin;

alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'sealed-list', 'second-price', 'package-deal', 'downhill'
  )
);

commit;
