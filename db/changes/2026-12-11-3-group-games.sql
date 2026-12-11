-- Group games saved as each player's own games: when a group game finishes,
-- every account in it (people and AI GMs; not CPU seats or guests) gets one
-- games row per series it played, from its side (The Cut: one per round it
-- played against the CPU). The rows have mode 'group', the group's mode in
-- match_mode, and group_match_id + group_series naming the series, so each is
-- written once. History only: Best Teams, game history, achievements and
-- profile stats read them; coins, ratings, missions and unlocks don't.
--
-- Needs 2026-12-11-2-games-match-mode.sql first (match_mode).
-- Run BEFORE the deploy: the group engines start writing these rows.
-- Group games already finished aren't backfilled.

begin;

alter table public.games drop constraint if exists games_mode_valid;
alter table public.games add constraint games_mode_valid check (mode in (
  'cpu', 'pvp_async', 'pvp_live', 'group',
  'blacktop', 'full-gm', 'gauntlet', 'playoff-run', 'career', 'mystery', 'deficit', 'nomination', 'sunk-cost',
  'xfactor', 'second-price', 'sealed-list', 'package-deal', 'falling-price', 'downhill',
  'open-book', 'luxury-tax', 'steal', 'bidding-war', 'read-the-room', 'tag-team', 'cinderella', 'survivor',
  'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market', 'franchise-tag', 'pick-auction'
));

alter table public.games drop constraint if exists games_match_mode_h2h;
alter table public.games add constraint games_match_mode_h2h check (
  match_mode is null or mode in ('pvp_async', 'pvp_live', 'group')
);

alter table public.games add column if not exists group_match_id uuid
  references public.group_matches (id) on delete set null;
alter table public.games add column if not exists group_series text;
alter table public.games drop constraint if exists games_group_rows;
alter table public.games add constraint games_group_rows check (
  (mode = 'group') = (group_series is not null)
);
create unique index if not exists games_group_match_id_user_id_group_series_idx
  on public.games (group_match_id, user_id, group_series);

commit;
