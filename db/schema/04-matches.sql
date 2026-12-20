-- 04 Matches: head-to-head games between two players (src/server/matchServer.ts).
-- The server writes everything; players read their own matches, open ones
-- and their own bids. Writes are version-checked (`.eq("version", n)`).

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,           -- join code
  category text not null,              -- the player pool id
  mode text,                           -- game mode; null on matches from before modes (= standard)
  format text not null default 'sealed',
  visibility text not null default 'private',
  status text not null default 'waiting',
  host_id uuid not null references public.profiles (id) on delete cascade,
  host_name text not null,
  guest_id uuid references public.profiles (id) on delete cascade,
  guest_name text,
  invitee_id uuid references public.profiles (id) on delete cascade,
  state jsonb,                         -- the draft; masked while live in Mystery (real one in match_secret_states)
  series jsonb,
  turn integer not null default 0,
  version integer not null default 0,
  host_ready boolean not null default false,
  guest_ready boolean not null default false,
  host_bid_in boolean not null default false,
  guest_bid_in boolean not null default false,
  host_misses integer not null default 0,
  guest_misses integer not null default 0,
  host_cpu boolean not null default false,  -- a CPU took over after missed turns
  guest_cpu boolean not null default false,
  shot_clock integer,
  xfactor boolean not null default false,
  round_deadline timestamptz,
  winner_id uuid references public.profiles (id) on delete set null,
  host_rating_change integer,
  guest_rating_change integer,
  host_rating_after integer,
  guest_rating_after integer,
  last_move_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint matches_status_valid check (status in ('waiting', 'active', 'done', 'forfeit', 'cancelled')),
  constraint matches_format_valid check (format in ('sealed', 'rounds', 'live')),
  constraint matches_visibility_valid check (visibility in ('private', 'public'))
);
-- Head-to-head modes (src/domain/modes/modes.ts GAME_MODES).
alter table public.matches drop constraint if exists matches_mode_valid;
alter table public.matches add constraint matches_mode_valid check (
  mode is null or mode in (
    'standard', 'blacktop', 'full-gm', 'deficit', 'mystery', 'nomination', 'sunk-cost', 'xfactor',
    'second-price', 'package-deal', 'downhill', 'falling-price', 'open-book', 'luxury-tax', 'steal',
    'bidding-war', 'one-man-show', 'snake-draft', 'mulligan', 'cut-and-choose', 'stock-market', 'franchise-tag',
    'pick-auction', 'give-and-take', 'locker-room'
  )
);

create index if not exists matches_host_idx on public.matches (host_id, last_move_at desc);
create index if not exists matches_guest_idx on public.matches (guest_id, last_move_at desc);
create index if not exists matches_invitee_idx on public.matches (invitee_id) where status = 'waiting';
create index if not exists matches_open_idx on public.matches (visibility, status, created_at desc);
create index if not exists matches_winner_idx on public.matches (winner_id) where winner_id is not null;

alter table public.matches enable row level security;
revoke all on public.matches from anon, authenticated;
grant select on public.matches to anon, authenticated;
drop policy if exists "Players read own matches" on public.matches;
create policy "Players read own matches"
  on public.matches for select
  to authenticated
  using (
    auth.uid() = host_id or auth.uid() = guest_id or auth.uid() = invitee_id
    -- The open-games list. A waiting private match is only its host's and invitee's;
    -- joining one by code or link goes through peek_match.
    or (status = 'waiting' and visibility = 'public')
  );

-- The seed that makes a match's pool and dice. Server only.
create table if not exists public.match_secrets (
  match_id uuid primary key references public.matches (id) on delete cascade,
  seed text not null
);
alter table public.match_secrets enable row level security;
revoke all on public.match_secrets from anon, authenticated;

-- Mystery: the real draft for each version while the row shows a masked one.
-- Inserting the next version is the lock against two writes at once. Server only.
create table if not exists public.match_secret_states (
  match_id uuid not null references public.matches (id) on delete cascade,
  version integer not null,
  state jsonb not null,
  created_at timestamptz not null default now(),
  primary key (match_id, version)
);
alter table public.match_secret_states enable row level security;
revoke all on public.match_secret_states from anon, authenticated;

-- Each player's bid per turn, sealed until both are in.
create table if not exists public.match_bids (
  match_id uuid not null references public.matches (id) on delete cascade,
  turn integer not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  passed boolean not null,
  amount integer not null default 0,
  list jsonb,                          -- sealed-list format: the whole list
  created_at timestamptz not null default now(),
  primary key (match_id, turn, user_id)
);
create index if not exists match_bids_user_idx on public.match_bids (user_id);
alter table public.match_bids enable row level security;
revoke all on public.match_bids from anon, authenticated;
grant select on public.match_bids to anon, authenticated;
drop policy if exists "Players read own bids" on public.match_bids;
create policy "Players read own bids"
  on public.match_bids for select
  to authenticated
  using (auth.uid() = user_id);

-- Mystery: the hints each player has bought on each turn.
create table if not exists public.match_hints (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  turn integer not null,
  revealed jsonb not null default '{}'::jsonb,
  spent integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (match_id, user_id, turn)
);
create index if not exists match_hints_user_idx on public.match_hints (user_id);
alter table public.match_hints enable row level security;
revoke all on public.match_hints from anon, authenticated;
grant select on public.match_hints to anon, authenticated;
drop policy if exists "Players read own hints" on public.match_hints;
create policy "Players read own hints"
  on public.match_hints for select
  to authenticated
  using (auth.uid() = user_id);

-- A waiting match, for the join screen (it isn't otherwise readable to a non-player).
create or replace function public.peek_match(p_id uuid)
returns setof public.matches
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.matches where id = p_id and status = 'waiting';
$$;
revoke all on function public.peek_match(uuid) from public, anon, authenticated;
grant execute on function public.peek_match(uuid) to anon, authenticated;
