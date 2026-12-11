-- 05 Groups: drafts for 2–8 players (Playoff Run, The Cut, Sealed List), with guests
-- who play without an account (src/server/groupServer.ts, src/server/groupOps.ts).
--
-- user_id is text in the member tables: an account id, or a guest id
-- checked against guest_tokens by the server. So it has no foreign key.

create table if not exists public.group_matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  category text not null,
  mode text not null default 'playoff-run',
  format text not null default 'sealed',
  pace text not null default 'async',
  size integer not null,
  visibility text not null default 'private',
  status text not null default 'waiting',
  host_id uuid not null references public.profiles (id) on delete cascade,
  host_name text not null,
  host_plays boolean not null default true,  -- false: the host runs the draft without a seat
  state jsonb,
  results jsonb,
  gauntlet jsonb,                      -- The Cut: rounds and eliminations
  invited jsonb not null default '[]'::jsonb, -- [{id, name, declined?}]: invited, not seated yet (src/domain/pvp/groupInvites)
  version integer not null default 0,
  list_deadline timestamptz,
  round_deadline timestamptz,
  custom_deadline timestamptz,
  last_move_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint group_matches_size_valid check (size between 2 and 8),
  constraint group_matches_status_valid check (status in ('waiting', 'active', 'done', 'cancelled')),
  constraint group_matches_mode_valid check (mode in ('playoff-run', 'gauntlet', 'sealed-list', 'read-the-room', 'tag-team')),
  constraint group_matches_format_valid check (format in ('sealed', 'rounds', 'live')),
  constraint group_matches_pace_valid check (pace in ('async', 'live')),
  constraint group_matches_visibility_valid check (visibility in ('private', 'public'))
);
-- Invites (2026-12-09): on databases made before it.
alter table public.group_matches add column if not exists invited jsonb not null default '[]'::jsonb;
create index if not exists group_matches_open_idx on public.group_matches (visibility, status, created_at desc);

create table if not exists public.group_members (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id text not null,
  name text not null,
  submitted boolean not null default false,
  bid_turn integer,
  misses integer not null default 0,
  cpu boolean not null default false,  -- a CPU seat, or a CPU took over
  place integer,
  rating_change integer,
  rating_after integer,
  joined_at timestamptz not null default now(),
  team smallint,                       -- Tag Team: which team (0 or 1); null in other modes
  primary key (match_id, user_id),
  constraint group_members_team_valid check (team is null or team in (0, 1))
);
create index if not exists group_members_user_idx on public.group_members (user_id, joined_at desc);

-- Defined after group_members: the policies below call it.
create or replace function public.is_group_member(p_match uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m where m.match_id = p_match and m.user_id = (auth.uid())::text
  );
$$;
revoke all on function public.is_group_member(uuid) from public, anon, authenticated;
grant execute on function public.is_group_member(uuid) to anon, authenticated;

-- Tag Team: whether the caller is on this team in this group (its team chat).
create or replace function public.is_group_team_member(p_match uuid, p_team smallint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.match_id = p_match and m.user_id = (auth.uid())::text and m.team = p_team
  );
$$;
revoke all on function public.is_group_team_member(uuid, smallint) from public, anon, authenticated;
grant execute on function public.is_group_team_member(uuid, smallint) to anon, authenticated;

-- Tag Team: whether the caller and `p_user` are on the same team in this group (they see each other's bids).
create or replace function public.is_group_teammate(p_match uuid, p_user text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members me
    join public.group_members them on them.match_id = me.match_id and them.team = me.team
    where me.match_id = p_match and me.user_id = (auth.uid())::text and me.team is not null
      and them.user_id = p_user
  );
$$;
revoke all on function public.is_group_teammate(uuid, text) from public, anon, authenticated;
grant execute on function public.is_group_teammate(uuid, text) to anon, authenticated;

alter table public.group_matches enable row level security;
revoke all on public.group_matches from anon, authenticated;
grant select on public.group_matches to anon, authenticated;
drop policy if exists "Members read their group matches" on public.group_matches;
create policy "Members read their group matches"
  on public.group_matches for select
  to authenticated
  using ((status = 'waiting' and visibility = 'public') or public.is_group_member(id));
drop policy if exists "Hosts read their group matches" on public.group_matches;
create policy "Hosts read their group matches"
  on public.group_matches for select
  using (host_id = auth.uid());
drop policy if exists "Anyone can view finished group matches" on public.group_matches;
create policy "Anyone can view finished group matches"
  on public.group_matches for select
  using (status = 'done');

alter table public.group_members enable row level security;
revoke all on public.group_members from anon, authenticated;
grant select on public.group_members to anon, authenticated;
-- A group's seats are readable by whoever can read the group (the policies on
-- group_matches above decide). Guests read through the server, and a private
-- lobby's join screen through peek_group.
drop policy if exists "Members read the member list" on public.group_members;
drop policy if exists "Anyone can view finished match members" on public.group_members;
drop policy if exists "Readers of a group read its seats" on public.group_members;
create policy "Readers of a group read its seats"
  on public.group_members for select
  using (exists (select 1 from public.group_matches g where g.id = match_id));

-- Sealed format: each player's whole bid list.
create table if not exists public.group_lists (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id text not null,
  list jsonb not null,
  created_at timestamptz not null default now(),
  primary key (match_id, user_id)
);
create index if not exists group_lists_user_idx on public.group_lists (user_id);
alter table public.group_lists enable row level security;
revoke all on public.group_lists from anon, authenticated;
grant select on public.group_lists to anon, authenticated;
drop policy if exists "Members read their own list" on public.group_lists;
create policy "Members read their own list"
  on public.group_lists for select
  using (user_id = (auth.uid())::text);

-- Rounds format: each player's bid per turn.
create table if not exists public.group_round_bids (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id text not null,
  turn integer not null,
  passed boolean not null,
  amount integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (match_id, user_id, turn)
);
alter table public.group_round_bids enable row level security;
revoke all on public.group_round_bids from anon, authenticated;
grant select on public.group_round_bids to anon, authenticated;
drop policy if exists "Members read their own round bids" on public.group_round_bids;
drop policy if exists "Members read their own and their teammates' round bids" on public.group_round_bids;
-- Tag Team: teammates see each other's bids (their team's bid is the total); the other team doesn't.
create policy "Members read their own and their teammates' round bids"
  on public.group_round_bids for select
  using (user_id = (auth.uid())::text or public.is_group_teammate(match_id, user_id));

-- The seed for a group's pool and dice. Server only.
create table if not exists public.group_secrets (
  match_id uuid primary key references public.group_matches (id) on delete cascade,
  seed text not null
);
alter table public.group_secrets enable row level security;
revoke all on public.group_secrets from anon, authenticated;

-- The Cut: each player's current run and every finished round. Server only.
create table if not exists public.group_gauntlet_runs (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id text not null,
  round integer not null,
  draft jsonb,
  version integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (match_id, user_id)
);
alter table public.group_gauntlet_runs enable row level security;
revoke all on public.group_gauntlet_runs from anon, authenticated;

create table if not exists public.group_gauntlet_rounds (
  match_id uuid not null references public.group_matches (id) on delete cascade,
  user_id text not null,
  round integer not null,
  draft jsonb not null,
  series jsonb not null,
  created_at timestamptz not null default now(),
  primary key (match_id, user_id, round)
);
alter table public.group_gauntlet_rounds enable row level security;
revoke all on public.group_gauntlet_rounds from anon, authenticated;

-- Guests: the secret token each guest's browser sends with every request
-- (x-guest-id + x-guest-token). Server only.
create table if not exists public.guest_tokens (
  guest_id text primary key,
  token uuid not null,
  match_id uuid not null references public.group_matches (id) on delete cascade,
  name text not null default 'Guest',
  created_at timestamptz not null default now()
);
create index if not exists guest_tokens_match_idx on public.guest_tokens (match_id);
alter table public.guest_tokens enable row level security;
revoke all on public.guest_tokens from anon, authenticated;

-- A waiting group and its members, for the join screen.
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
revoke all on function public.peek_group(uuid) from public, anon, authenticated;
grant execute on function public.peek_group(uuid) to anon, authenticated;

-- A join code → the waiting group or head-to-head match it belongs to.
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
revoke all on function public.find_by_code(text) from public, anon, authenticated;
grant execute on function public.find_by_code(text) to anon, authenticated;

-- A finished group game's series, saved as each account's own games rows
-- (games.mode 'group'; src/domain/pvp/groupGames.ts): which group, and which
-- of its series. History only: these rows pay no coins and count for no
-- missions, ratings or unlocks (the group tables above do that). Here rather
-- than in 02-games because they point at group_matches.
alter table public.games add column if not exists group_match_id uuid
  references public.group_matches (id) on delete set null;
alter table public.games add column if not exists group_series text;
alter table public.games drop constraint if exists games_group_rows;
alter table public.games add constraint games_group_rows check (
  (mode = 'group') = (group_series is not null)
);
-- Each series once per player (the engines insert with this as the conflict target).
create unique index if not exists games_group_match_id_user_id_group_series_idx
  on public.games (group_match_id, user_id, group_series);
