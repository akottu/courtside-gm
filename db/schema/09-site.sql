-- 09 Site features outside the game itself: the weekly tournament, the
-- daily poll, the visitor funnel and the home page's weekly features. Needs 05 (groups) for tournaments.

-- The weekly tournament (app/api/tournament). Hidden from the site until
-- the feature ships. Server only writes.
create table if not exists public.daily_tournaments (
  id uuid primary key default gen_random_uuid(),
  date text not null unique,
  pool_id text not null,
  pool_name text not null,
  status text not null default 'open' check (status in ('open', 'full', 'resolved')),
  entries jsonb not null default '[]'::jsonb,
  bracket jsonb,
  -- Known bug: a CPU can win, and its id ("cpu-3") isn't a uuid, so saving
  -- a CPU win fails. Fix before the feature ships.
  winner_id uuid,
  winner_name text,
  group_match_id uuid references public.group_matches (id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
comment on column public.daily_tournaments.date is
  'The tournament week, e.g. 2026-W48 (not a date). Kept as "date" until the tournament feature ships.';
create index if not exists daily_tournaments_group_match_idx on public.daily_tournaments (group_match_id) where group_match_id is not null;

alter table public.daily_tournaments enable row level security;
revoke all on public.daily_tournaments from anon, authenticated;
grant select on public.daily_tournaments to anon, authenticated;
drop policy if exists "Anyone can read tournaments" on public.daily_tournaments;
create policy "Anyone can read tournaments"
  on public.daily_tournaments for select
  using (true);

-- The daily poll on the home page (src/domain/progression/dailyPoll.ts, /api/poll). One vote
-- per account, or per browser id for signed-out visitors. Server only.
create table if not exists public.poll_votes (
  poll text not null,                  -- the poll's Eastern day, e.g. '2026-11-26'
  voter text not null,                 -- account id, or 'v:' || browser id
  user_id uuid references auth.users (id) on delete set null,
  choice smallint not null check (choice in (0, 1)),
  at timestamptz not null default now(),
  primary key (poll, voter)
);
create index if not exists poll_votes_user_idx on public.poll_votes (user_id) where user_id is not null;
alter table public.poll_votes enable row level security;
revoke all on public.poll_votes from anon, authenticated;

-- Anonymous visitor funnel (/api/track writes, /admin/funnel reads). Server only.
create table if not exists public.funnel_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  vid text not null,                   -- random id kept in the visitor's browser
  event text not null,                 -- visit | came_back | draft_started | draft_finished | shared
  path text,
  props jsonb not null default '{}'::jsonb,
  device text                          -- phone | desktop
);
create index if not exists funnel_events_at_idx on public.funnel_events (at desc);
create index if not exists funnel_events_vid_idx on public.funnel_events (vid, at);
alter table public.funnel_events enable row level security;
revoke all on public.funnel_events from anon, authenticated;

-- The AI GMs run from GitHub Actions (.github/workflows/bots.yml), not from a
-- database job calling the site: nothing here schedules anything.

-- The home page's weekly features (src/domain/progression/weeklyFeatures): last week's featured GMs, teams and
-- games, worked out once by the bots job (src/server/weeklyFeatures) and kept as one row per week, keyed by the
-- week's Monday ("2026-12-21"). Everyone reads it; the server writes it.
create table if not exists public.weekly_features (
  week text primary key,
  features jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.weekly_features enable row level security;
revoke all on public.weekly_features from anon, authenticated;
grant select on public.weekly_features to anon, authenticated;
drop policy if exists "Anyone reads the weekly features" on public.weekly_features;
create policy "Anyone reads the weekly features"
  on public.weekly_features for select
  to anon, authenticated
  using (true);
