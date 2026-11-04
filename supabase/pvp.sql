-- ===========================================================================
-- Courtside GM — head-to-head (async PvP)
-- Idempotent: safe to run more than once. Run after schema.sql.
--
-- Secrecy model: clients can READ their own matches and their own bids, and
-- nothing else. Every write goes through the /api/match server route using
-- the service role, which resolves a round only once both bids are in. The
-- match state clients can read never contains a bid for the round in play.
-- ===========================================================================

-- PvP rating lives on the profile: one Elo rating across all game types.
alter table public.profiles add column if not exists pvp_rating integer not null default 1000;
alter table public.profiles add column if not exists pvp_wins integer not null default 0;
alter table public.profiles add column if not exists pvp_losses integer not null default 0;

-- Opponent's display name on a PvP game row, so history reads "vs Sam".
alter table public.games add column if not exists opponent_name text;

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  -- Short join code shown alongside the link, e.g. 'K7PQ2M'.
  code text not null unique,
  category text not null,
  host_id uuid not null references public.profiles (id) on delete cascade,
  guest_id uuid references public.profiles (id) on delete cascade,
  host_name text not null,
  guest_name text,
  -- waiting: no opponent yet · active: drafting · done: series played ·
  -- forfeit: ended by a 72-hour no-show · cancelled: host withdrew before anyone joined
  status text not null default 'waiting',
  -- The draft from the host's side ("user" = host, "cpu" = guest). Never
  -- holds a bid for the round still being bid on.
  state jsonb,
  -- Counts resolved bidding rounds; bids are keyed by it.
  turn integer not null default 0,
  -- Whether each side has bid on the current turn (the amount stays secret).
  host_bid_in boolean not null default false,
  guest_bid_in boolean not null default false,
  -- The simulated series from the host's side, once done.
  series jsonb,
  winner_id uuid references public.profiles (id),
  host_rating_change integer,
  guest_rating_change integer,
  -- Optimistic concurrency: every server write bumps this and checks it.
  version integer not null default 0,
  last_move_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint matches_status_valid check (status in ('waiting', 'active', 'done', 'forfeit', 'cancelled'))
);

-- The match seed (pool, coin flips, series) lives apart from the match row
-- so players can never read it: no select policy at all, server only.
create table if not exists public.match_secrets (
  match_id uuid primary key references public.matches (id) on delete cascade,
  seed text not null
);

create index if not exists matches_host_idx on public.matches (host_id, last_move_at desc);
create index if not exists matches_guest_idx on public.matches (guest_id, last_move_at desc);

create table if not exists public.match_bids (
  match_id uuid not null references public.matches (id) on delete cascade,
  turn integer not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  passed boolean not null,
  amount integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (match_id, turn, user_id)
);

alter table public.matches enable row level security;
alter table public.match_bids enable row level security;
alter table public.match_secrets enable row level security;

-- Players read their own matches. A waiting match is readable by any
-- signed-in user so an invite link can show "join this match".
drop policy if exists "Players read own matches" on public.matches;
create policy "Players read own matches"
  on public.matches for select
  to authenticated
  using (auth.uid() = host_id or auth.uid() = guest_id or status = 'waiting');

-- A player reads only their own bids. No insert/update/delete policies on
-- either table: all writes go through the server route.
drop policy if exists "Players read own bids" on public.match_bids;
create policy "Players read own bids"
  on public.match_bids for select
  to authenticated
  using (auth.uid() = user_id);

-- Live updates: clients subscribe to their match row.
do $$
begin
  alter publication supabase_realtime add table public.matches;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- PvP leaderboard: public, like the CPU one.
create or replace function public.get_pvp_leaderboard(p_limit integer default 10)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  pvp_rating integer,
  pvp_wins integer,
  pvp_losses integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.avatar_url, p.pvp_rating, p.pvp_wins, p.pvp_losses
  from public.profiles p
  where p.pvp_wins + p.pvp_losses > 0
  order by p.pvp_rating desc, p.pvp_wins desc, p.display_name asc
  limit least(greatest(coalesce(p_limit, 10), 1), 100);
$$;

revoke all on function public.get_pvp_leaderboard(integer) from public;
grant execute on function public.get_pvp_leaderboard(integer) to anon, authenticated;

notify pgrst, 'reload schema';
