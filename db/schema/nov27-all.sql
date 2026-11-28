-- All three in order: rating-scale.sql, cpu-ratings-start.sql, franchise.sql. Safe to run more than once.

-- The stretched rating scale (lib/rating.ts) and rated games against the CPU.
-- Safe to run more than once.

-- 1. Stretch every existing rating: its distance from 1000 is tripled, once.
create table if not exists public.migrations_done (
  id text primary key,
  done_at timestamptz not null default now()
);
alter table public.migrations_done enable row level security;

do $$
begin
  if not exists (select 1 from public.migrations_done where id = 'rating-scale-x3') then
    update public.ratings set rating = 1000 + (rating - 1000) * 3;
    insert into public.migrations_done (id) values ('rating-scale-x3');
  end if;
end $$;

-- 2. Each CPU level's rating in each mode. It starts at the level's target
--    (Rookie 300 … Legend 2100) and moves with every rated game against a person.
create table if not exists public.cpu_ratings (
  mode text not null,
  tier text not null,
  rating integer not null,
  wins integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (mode, tier)
);
alter table public.cpu_ratings enable row level security;
drop policy if exists "CPU ratings are public" on public.cpu_ratings;
create policy "CPU ratings are public" on public.cpu_ratings for select using (true);

insert into public.cpu_ratings (mode, tier, rating)
select m.mode, t.tier, t.rating
from (values
  ('standard'), ('blacktop'), ('full-gm'), ('deficit'), ('mystery'), ('nomination'), ('sunk-cost'),
  ('xfactor'), ('second-price'), ('sealed-list'), ('package-deal'), ('falling-price'), ('downhill')
) as m(mode)
cross join (values
  ('rookie', 300), ('pro', 600), ('starter', 900), ('all-star', 1200),
  ('superstar', 1500), ('hall-of-fame', 1800), ('legend', 2100)
) as t(tier, rating)
on conflict (mode, tier) do nothing;

-- 3. A CPU game's rating result, written once by the server when the game's
--    rewards are claimed (rating_change set means it has been rated).
alter table public.games add column if not exists cpu_tier text;
alter table public.games add column if not exists cpu_rating integer;
alter table public.games add column if not exists rating_change integer;
alter table public.games add column if not exists rating_after integer;

-- 4. Updating a rating by a change, in one statement, so two games finishing
--    at once can't overwrite each other.
create or replace function public.bump_rating(p_user uuid, p_format text, p_change integer, p_won boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_rating integer;
begin
  insert into public.ratings (user_id, format, rating, wins, losses, updated_at)
  values (p_user, p_format, 1000 + p_change, case when p_won then 1 else 0 end, case when p_won then 0 else 1 end, now())
  on conflict (user_id, format) do update
    set rating = public.ratings.rating + p_change,
        wins = public.ratings.wins + case when p_won then 1 else 0 end,
        losses = public.ratings.losses + case when p_won then 0 else 1 end,
        updated_at = now()
  returning rating into next_rating;
  return next_rating;
end $$;

create or replace function public.bump_cpu_rating(p_mode text, p_tier text, p_change integer, p_won boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_rating integer;
begin
  update public.cpu_ratings
    set rating = rating + p_change,
        wins = wins + case when p_won then 1 else 0 end,
        losses = losses + case when p_won then 0 else 1 end,
        updated_at = now()
    where mode = p_mode and tier = p_tier
  returning rating into next_rating;
  return next_rating;
end $$;

revoke all on function public.bump_rating(uuid, text, integer, boolean) from public, anon, authenticated;
revoke all on function public.bump_cpu_rating(text, text, integer, boolean) from public, anon, authenticated;

-- Each CPU level's starting rating in each mode, from the CPU arena
-- (scripts/cpu-tuning-apply.ts). Run after db/schema/rating-scale.sql.
-- Only levels that haven't played anyone yet are moved. Safe to run again.
update public.cpu_ratings c
set rating = v.rating, updated_at = now()
from (values
  ('full-gm', 'rookie', 833),
  ('full-gm', 'pro', 1090),
  ('full-gm', 'starter', 1153),
  ('full-gm', 'all-star', 1639),
  ('full-gm', 'superstar', 1677),
  ('full-gm', 'hall-of-fame', 1937),
  ('full-gm', 'legend', 2100),
  ('blacktop', 'rookie', 890),
  ('blacktop', 'pro', 1169),
  ('blacktop', 'starter', 1414),
  ('blacktop', 'all-star', 1510),
  ('blacktop', 'superstar', 1545),
  ('blacktop', 'hall-of-fame', 1801),
  ('blacktop', 'legend', 2100),
  ('second-price', 'rookie', 1117),
  ('second-price', 'pro', 1285),
  ('second-price', 'starter', 1300),
  ('second-price', 'all-star', 1451),
  ('second-price', 'superstar', 1531),
  ('second-price', 'hall-of-fame', 1718),
  ('second-price', 'legend', 2100),
  ('sealed-list', 'rookie', 1427),
  ('sealed-list', 'pro', 1508),
  ('sealed-list', 'starter', 1670),
  ('sealed-list', 'all-star', 1695),
  ('sealed-list', 'superstar', 1843),
  ('sealed-list', 'hall-of-fame', 1868),
  ('sealed-list', 'legend', 2100),
  ('package-deal', 'rookie', 1140),
  ('package-deal', 'pro', 1223),
  ('package-deal', 'starter', 1451),
  ('package-deal', 'all-star', 1476),
  ('package-deal', 'superstar', 1778),
  ('package-deal', 'hall-of-fame', 1803),
  ('package-deal', 'legend', 2100),
  ('standard', 'rookie', 638),
  ('standard', 'pro', 762),
  ('standard', 'starter', 1247),
  ('standard', 'all-star', 1341),
  ('standard', 'superstar', 1607),
  ('standard', 'hall-of-fame', 1783),
  ('standard', 'legend', 2100),
  ('deficit', 'rookie', 706),
  ('deficit', 'pro', 853),
  ('deficit', 'starter', 1249),
  ('deficit', 'all-star', 1508),
  ('deficit', 'superstar', 1616),
  ('deficit', 'hall-of-fame', 1950),
  ('deficit', 'legend', 2100),
  ('nomination', 'rookie', 659),
  ('nomination', 'pro', 852),
  ('nomination', 'starter', 1236),
  ('nomination', 'all-star', 1292),
  ('nomination', 'superstar', 1537),
  ('nomination', 'hall-of-fame', 1619),
  ('nomination', 'legend', 2100),
  ('sunk-cost', 'rookie', 868),
  ('sunk-cost', 'pro', 1002),
  ('sunk-cost', 'starter', 1237),
  ('sunk-cost', 'all-star', 1304),
  ('sunk-cost', 'superstar', 1542),
  ('sunk-cost', 'hall-of-fame', 1825),
  ('sunk-cost', 'legend', 2100),
  ('xfactor', 'rookie', 571),
  ('xfactor', 'pro', 870),
  ('xfactor', 'starter', 1196),
  ('xfactor', 'all-star', 1318),
  ('xfactor', 'superstar', 1575),
  ('xfactor', 'hall-of-fame', 1715),
  ('xfactor', 'legend', 2100),
  ('falling-price', 'rookie', 680),
  ('falling-price', 'pro', 889),
  ('falling-price', 'starter', 1248),
  ('falling-price', 'all-star', 1334),
  ('falling-price', 'superstar', 1675),
  ('falling-price', 'hall-of-fame', 1770),
  ('falling-price', 'legend', 2100),
  ('downhill', 'rookie', 705),
  ('downhill', 'pro', 792),
  ('downhill', 'starter', 971),
  ('downhill', 'all-star', 1233),
  ('downhill', 'superstar', 1470),
  ('downhill', 'hall-of-fame', 1779),
  ('downhill', 'legend', 2100),
  ('mystery', 'rookie', 638),
  ('mystery', 'pro', 762),
  ('mystery', 'starter', 1247),
  ('mystery', 'all-star', 1341),
  ('mystery', 'superstar', 1607),
  ('mystery', 'hall-of-fame', 1783),
  ('mystery', 'legend', 2100)
) as v(mode, tier, rating)
where c.mode = v.mode and c.tier = v.tier and c.wins = 0 and c.losses = 0;

-- Franchise of the Month (lib/franchise.ts, lib/franchiseServer.ts).
-- Everything is public to read (the league is public); only the server writes.
-- Safe to run more than once.

-- One team per GM per month. roster: [{ "player_id": 123, "paid": 12, "at": "…" }].
create table if not exists public.franchise_teams (
  month text not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_day integer not null default 0,
  roster jsonb not null default '[]'::jsonb,
  spent integer not null default 0,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (month, user_id)
);

-- Each day a GM opens the board (each is worth $10 after the first).
create table if not exists public.franchise_checkins (
  month text not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  day integer not null,
  primary key (month, user_id, day)
);

-- Every lot that's ever been on a month's board. The open ones are the board.
create table if not exists public.franchise_lots (
  id uuid primary key default gen_random_uuid(),
  month text not null,
  slot integer not null,
  tier text not null,
  player_id integer not null,
  start_price integer not null,
  listed_at timestamptz not null default now(),
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz,
  price_paid integer,
  dropped_at timestamptz
);
-- At most one open lot per spot: this is what keeps two servers from both refilling a spot.
create unique index if not exists franchise_lots_open
  on public.franchise_lots (month, slot)
  where claimed_by is null and dropped_at is null;
create index if not exists franchise_lots_month on public.franchise_lots (month, listed_at desc);

-- A finished month: final standings and the playoff bracket (written once).
create table if not exists public.franchise_results (
  month text primary key,
  standings jsonb not null,
  bracket jsonb not null,
  champion uuid,
  created_at timestamptz not null default now()
);

alter table public.franchise_teams enable row level security;
alter table public.franchise_checkins enable row level security;
alter table public.franchise_lots enable row level security;
alter table public.franchise_results enable row level security;

drop policy if exists "Franchise teams are public" on public.franchise_teams;
create policy "Franchise teams are public" on public.franchise_teams for select using (true);
drop policy if exists "Franchise lots are public" on public.franchise_lots;
create policy "Franchise lots are public" on public.franchise_lots for select using (true);
drop policy if exists "Franchise results are public" on public.franchise_results;
create policy "Franchise results are public" on public.franchise_results for select using (true);
drop policy if exists "Own franchise check-ins" on public.franchise_checkins;
create policy "Own franchise check-ins" on public.franchise_checkins for select to authenticated using (auth.uid() = user_id);

-- Live updates: the board changes as people claim.
do $$
begin
  alter publication supabase_realtime add table public.franchise_lots;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
