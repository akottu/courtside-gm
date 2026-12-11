-- Franchise of the Month: a head coach, the 14th spot. Run BEFORE deploying the code that uses it
-- (it only adds: the code before it ignores these columns).
--
-- A lot is a player (player_id, season) or a coach (coach: an id in src/content/coaches.ts), never both.
alter table public.franchise_lots add column if not exists coach text;
alter table public.franchise_lots alter column player_id drop not null;
alter table public.franchise_lots drop constraint if exists franchise_lots_player_or_coach;
alter table public.franchise_lots
  add constraint franchise_lots_player_or_coach check (num_nonnulls(player_id, coach) = 1);

-- A team's coach: { "id": "phil-jackson", "paid": 12 }, or null for none yet.
alter table public.franchise_teams add column if not exists coach jsonb;
