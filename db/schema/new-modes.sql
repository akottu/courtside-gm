-- Four new alternative modes (Nov 2026): Second Price, Sealed List,
-- Package Deal and Falling Price. Games in them are saved with these mode
-- names, so the games table has to allow them. Run once in the SQL editor.

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games
  add constraint games_mode_valid
  check (mode in ('cpu', 'pvp_async', 'pvp_live', 'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery',
                  'deficit', 'nomination', 'sunk-cost', 'xfactor',
                  'second-price', 'sealed-list', 'package-deal', 'falling-price'));

notify pgrst, 'reload schema';
