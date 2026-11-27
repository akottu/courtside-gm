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
