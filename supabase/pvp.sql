-- ===========================================================================
-- Courtside GM — head-to-head (async PvP)
-- Idempotent: safe to run more than once. Run after schema.sql.
--
-- Secrecy model: clients can READ their own matches and their own bids, and
-- nothing else. Every write goes through the /api/match server route using
-- the service role, which resolves a round only once both bids are in. The
-- match state clients can read never contains a bid for the round in play.
-- ===========================================================================

-- Opponent's display name on a PvP game row, so history reads "vs Sam".
alter table public.games add column if not exists opponent_name text;

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  -- Short join code shown alongside the link, e.g. 'K7PQ2M'.
  code text not null unique,
  category text not null,
  -- 'sealed': each player submits bids on the whole pool in one turn.
  -- 'rounds': one player at a time, both bidding on each.
  format text not null default 'sealed',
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
  -- Sealed format: the whole list, [{ player_id, passed, amount }] in pool order.
  list jsonb,
  created_at timestamptz not null default now(),
  primary key (match_id, turn, user_id)
);

-- Re-running against tables created before sealed lists existed.
alter table public.matches add column if not exists format text not null default 'sealed';
alter table public.match_bids add column if not exists list jsonb;
do $$
begin
  alter table public.matches
    add constraint matches_format_valid check (format in ('sealed', 'rounds'));
exception
  when duplicate_object then null;
end $$;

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

-- One Elo rating per player per FORMAT ('sealed', 'rounds', and later
-- multiplayer or live). Player pools are not rated: they rotate and are
-- tracked as stats. Public to read; written only by the server route.
create table if not exists public.ratings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  format text not null,
  rating integer not null default 1000,
  wins integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, format)
);

alter table public.ratings enable row level security;

drop policy if exists "Ratings are public" on public.ratings;
create policy "Ratings are public"
  on public.ratings for select
  using (true);

create index if not exists ratings_format_rating_idx on public.ratings (format, rating desc);

-- Live updates: clients subscribe to their match row.
do $$
begin
  alter publication supabase_realtime add table public.matches;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- PvP leaderboard for one format: public, like the CPU one.
drop function if exists public.get_pvp_leaderboard(integer);
create or replace function public.get_pvp_leaderboard(p_format text, p_limit integer default 10)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  rating integer,
  wins integer,
  losses integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.avatar_url, r.rating, r.wins, r.losses
  from public.ratings r
    join public.profiles p on p.id = r.user_id
  where r.format = p_format and r.wins + r.losses > 0
  order by r.rating desc, r.wins desc, p.display_name asc
  limit least(greatest(coalesce(p_limit, 10), 1), 100);
$$;

revoke all on function public.get_pvp_leaderboard(text, integer) from public;
grant execute on function public.get_pvp_leaderboard(text, integer) to anon, authenticated;

-- ===========================================================================
-- Group matches: 3-8 GMs, one shared pool, sealed lists, playoff bracket
-- Same secrecy model: members read the match and who has submitted; each
-- member reads only their own list; all writes go through /api/group.
-- ===========================================================================

create table if not exists public.group_matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  category text not null,
  -- How many GMs the host invited for; the draft starts when it fills, or
  -- earlier if the host starts it with at least 3.
  size integer not null,
  host_id uuid not null references public.profiles (id) on delete cascade,
  host_name text not null,
  status text not null default 'waiting',
  -- GroupState (lib/groupDraft.ts): pool, seats, priority, history.
  state jsonb,
  -- GroupResults: seeds, bracket rounds, champion, places.
  results jsonb,
  version integer not null default 0,
  last_move_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint group_matches_size_valid check (size between 3 and 8),
  constraint group_matches_status_valid check (status in ('waiting', 'active', 'done', 'cancelled'))
);

create table if not exists public.group_members (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  submitted boolean not null default false,
  place integer,
  rating_change integer,
  joined_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

create table if not exists public.group_lists (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  list jsonb not null,
  created_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

create table if not exists public.group_secrets (
  match_id uuid primary key references public.group_matches (id) on delete cascade,
  seed text not null
);

create index if not exists group_members_user_idx on public.group_members (user_id, joined_at desc);

alter table public.group_matches enable row level security;
alter table public.group_members enable row level security;
alter table public.group_lists enable row level security;
alter table public.group_secrets enable row level security;

-- Membership check that policies can use without recursing into
-- group_members' own policy.
create or replace function public.is_group_member(p_match uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m where m.match_id = p_match and m.user_id = auth.uid()
  );
$$;

revoke all on function public.is_group_member(uuid) from public;
grant execute on function public.is_group_member(uuid) to authenticated;

drop policy if exists "Members read their group matches" on public.group_matches;
create policy "Members read their group matches"
  on public.group_matches for select
  to authenticated
  using (status = 'waiting' or public.is_group_member(id));

drop policy if exists "Members read the member list" on public.group_members;
create policy "Members read the member list"
  on public.group_members for select
  to authenticated
  using (
    public.is_group_member(match_id)
    or exists (select 1 from public.group_matches g where g.id = match_id and g.status = 'waiting')
  );

drop policy if exists "Members read their own list" on public.group_lists;
create policy "Members read their own list"
  on public.group_lists for select
  to authenticated
  using (auth.uid() = user_id);

do $$
begin
  alter publication supabase_realtime add table public.group_matches;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.group_members;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ===========================================================================
-- Online play and live mode
-- ===========================================================================

-- private: invite link or code only · public: listed in the Online lobby
alter table public.matches add column if not exists visibility text not null default 'private';
alter table public.group_matches add column if not exists visibility text not null default 'private';

-- Live 1v1 ('live' format): when the current round's shot clock runs out.
alter table public.matches add column if not exists round_deadline timestamptz;
-- Group pace: 'async' (take your time) or 'live' (lists due on a clock).
alter table public.group_matches add column if not exists pace text not null default 'async';
alter table public.group_matches add column if not exists list_deadline timestamptz;

do $$
begin
  alter table public.matches drop constraint if exists matches_format_valid;
  alter table public.matches add constraint matches_format_valid check (format in ('sealed', 'rounds', 'live'));
  alter table public.matches add constraint matches_visibility_valid check (visibility in ('private', 'public'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.group_matches add constraint group_matches_visibility_valid check (visibility in ('private', 'public'));
  alter table public.group_matches add constraint group_matches_pace_valid check (pace in ('async', 'live'));
exception
  when duplicate_object then null;
end $$;

create index if not exists matches_open_idx on public.matches (visibility, status, created_at desc);
create index if not exists group_matches_open_idx on public.group_matches (visibility, status, created_at desc);

-- Only PUBLIC waiting matches are listable now. A private invite is opened
-- through the peek functions below, which need the unguessable id or code.
drop policy if exists "Players read own matches" on public.matches;
create policy "Players read own matches"
  on public.matches for select
  to authenticated
  using (auth.uid() = host_id or auth.uid() = guest_id or (status = 'waiting' and visibility = 'public'));

drop policy if exists "Members read their group matches" on public.group_matches;
create policy "Members read their group matches"
  on public.group_matches for select
  to authenticated
  using ((status = 'waiting' and visibility = 'public') or public.is_group_member(id));

drop policy if exists "Members read the member list" on public.group_members;
create policy "Members read the member list"
  on public.group_members for select
  to authenticated
  using (
    public.is_group_member(match_id)
    or exists (
      select 1 from public.group_matches g
      where g.id = match_id and g.status = 'waiting' and g.visibility = 'public'
    )
  );

-- An invite link: the waiting match behind an id, public or private.
create or replace function public.peek_match(p_id uuid)
returns setof public.matches
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.matches where id = p_id and status = 'waiting';
$$;

-- A group invite link: the waiting lobby and who's in it.
create or replace function public.peek_group(p_id uuid)
returns table (match jsonb, members jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select to_jsonb(g), coalesce(
    (select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', m.name, 'submitted', m.submitted,
                                         'place', m.place, 'rating_change', m.rating_change, 'joined_at', m.joined_at)
                      order by m.joined_at)
     from public.group_members m where m.match_id = g.id),
    '[]'::jsonb)
  from public.group_matches g
  where g.id = p_id and g.status = 'waiting';
$$;

-- A join code typed on the home page: which kind of match, and its id.
create or replace function public.find_by_code(p_code text)
returns table (kind text, id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select 'group', g.id from public.group_matches g where g.code = upper(p_code) and g.status = 'waiting'
  union all
  select 'duel', m.id from public.matches m where m.code = upper(p_code) and m.status = 'waiting'
  limit 1;
$$;

revoke all on function public.peek_match(uuid) from public;
revoke all on function public.peek_group(uuid) from public;
revoke all on function public.find_by_code(text) from public;
grant execute on function public.peek_match(uuid) to authenticated;
grant execute on function public.peek_group(uuid) to authenticated;
grant execute on function public.find_by_code(text) to authenticated;

-- New players show up as first name + last initial ("Anish K."), not their
-- full Google name; anyone can change it on their profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  full_name text := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'GM'
  );
  first_part text := split_part(full_name, ' ', 1);
  last_part text := nullif(regexp_replace(full_name, '^\S+\s*', ''), '');
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    case when last_part is null then first_part else first_part || ' ' || upper(left(last_part, 1)) || '.' end,
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Live 1v1 ready check: the shot clock waits until both players tap Ready.
alter table public.matches add column if not exists host_ready boolean not null default false;
alter table public.matches add column if not exists guest_ready boolean not null default false;
-- Matches already underway (or over) count as ready so nothing stalls.
update public.matches set host_ready = true, guest_ready = true where status <> 'waiting' and not (host_ready and guest_ready);

notify pgrst, 'reload schema';

-- ===========================================================================
-- Group formats and daily clocks
-- Groups get the same three formats as 1v1: sealed lists, round by round
-- (async, one day per move) and live (round by round on a shot clock).
-- ===========================================================================

alter table public.group_matches add column if not exists format text not null default 'sealed';
-- Round-by-round groups: when the current player's bidding closes.
alter table public.group_matches add column if not exists round_deadline timestamptz;
-- Which round (draft history length) this member last bid in, so everyone
-- can see who's in without seeing the bid itself.
alter table public.group_members add column if not exists bid_turn integer;

do $$
begin
  alter table public.group_matches add constraint group_matches_format_valid check (format in ('sealed', 'rounds', 'live'));
exception
  when duplicate_object then null;
end $$;

-- One bid per member per round. Readable only by its owner, like lists.
create table if not exists public.group_round_bids (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  turn integer not null,
  passed boolean not null,
  amount integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (match_id, user_id, turn)
);
alter table public.group_round_bids enable row level security;

drop policy if exists "Members read their own round bids" on public.group_round_bids;
create policy "Members read their own round bids"
  on public.group_round_bids for select
  to authenticated
  using (auth.uid() = user_id);

-- Live 1v1 ready check: the shot clock waits until both players tap Ready.
alter table public.matches add column if not exists host_ready boolean not null default false;
alter table public.matches add column if not exists guest_ready boolean not null default false;
-- Matches already underway (or over) count as ready so nothing stalls.
update public.matches set host_ready = true, guest_ready = true where status <> 'waiting' and not (host_ready and guest_ready);

notify pgrst, 'reload schema';

-- ===========================================================================
-- No-shows: missed clocks and CPU takeover
-- After enough missed move clocks in a row (2 async, 3 live), the CPU plays a
-- seat until its owner moves again.
-- ===========================================================================

alter table public.matches add column if not exists host_misses integer not null default 0;
alter table public.matches add column if not exists guest_misses integer not null default 0;
alter table public.matches add column if not exists host_cpu boolean not null default false;
alter table public.matches add column if not exists guest_cpu boolean not null default false;
alter table public.group_members add column if not exists misses integer not null default 0;
alter table public.group_members add column if not exists cpu boolean not null default false;

notify pgrst, 'reload schema';
