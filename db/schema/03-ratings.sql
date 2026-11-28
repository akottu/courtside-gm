-- 03 Ratings: each player's rating per game mode, and each CPU level's
-- rating per mode. Written only by the server, through the bump functions,
-- so two games finishing at once can't overwrite each other.
-- Starting CPU ratings: db/seed/cpu-ratings.sql.

create table if not exists public.ratings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  format text not null,                -- the game mode id, e.g. 'standard', 'blacktop'
  rating integer not null default 1000,
  wins integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, format)
);
create index if not exists ratings_format_rating_idx on public.ratings (format, rating desc);

alter table public.ratings enable row level security;
revoke all on public.ratings from anon, authenticated;
grant select on public.ratings to anon, authenticated;
drop policy if exists "Ratings are public" on public.ratings;
create policy "Ratings are public"
  on public.ratings for select
  using (true);

create table if not exists public.cpu_ratings (
  mode text not null,
  tier text not null,                  -- 'rookie' … 'legend' (src/domain/cpu/cpu.ts CPU_TIER_IDS)
  rating integer not null,
  wins integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (mode, tier)
);

alter table public.cpu_ratings enable row level security;
revoke all on public.cpu_ratings from anon, authenticated;
grant select on public.cpu_ratings to anon, authenticated;
drop policy if exists "CPU ratings are public" on public.cpu_ratings;
create policy "CPU ratings are public"
  on public.cpu_ratings for select
  using (true);

-- Add p_change to a player's rating in one statement. Returns the new rating.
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
end
$$;
revoke all on function public.bump_rating(uuid, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.bump_rating(uuid, text, integer, boolean) to service_role;

-- The same for a CPU level.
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
end
$$;
revoke all on function public.bump_cpu_rating(text, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.bump_cpu_rating(text, text, integer, boolean) to service_role;
