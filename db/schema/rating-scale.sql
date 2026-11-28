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
