-- Downhill (Nov 2026): games in it are saved with mode 'downhill', so the
-- games table has to allow it. Run once in the SQL editor (after new-modes.sql).

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games
  add constraint games_mode_valid
  check (mode in ('cpu', 'pvp_async', 'pvp_live', 'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery',
                  'deficit', 'nomination', 'sunk-cost', 'xfactor',
                  'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill'));

notify pgrst, 'reload schema';
