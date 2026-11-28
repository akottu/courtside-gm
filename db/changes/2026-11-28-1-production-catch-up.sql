-- Bring production up to date with db/schema/ (Phase 3).
--
-- Written from the production audit of 2026-11-28 (db/tools/schema-audit.sql).
-- Runs as one transaction: if any statement fails, nothing changes.
-- Safe to re-run. Run it any time; no deploy has to come first.

begin;

-- ── 1. Tables the code uses that production never got ──────────────────
-- admins: src/server/apiServer.ts requireAdmin(). Without it every admin page refuses.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

-- funnel_events: written by /api/track, read by /admin/funnel. Server only.
create table if not exists public.funnel_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  vid text not null,
  event text not null,
  path text,
  props jsonb not null default '{}'::jsonb,
  device text
);
create index if not exists funnel_events_at_idx on public.funnel_events (at desc);
create index if not exists funnel_events_vid_idx on public.funnel_events (vid, at);
alter table public.funnel_events enable row level security;

-- Mystery head-to-head: the real draft per version (server only), and the
-- hints each player has bought (players read their own).
create table if not exists public.match_secret_states (
  match_id uuid not null references public.matches (id) on delete cascade,
  version integer not null,
  state jsonb not null,
  created_at timestamptz not null default now(),
  primary key (match_id, version)
);
alter table public.match_secret_states enable row level security;

create table if not exists public.match_hints (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  turn integer not null,
  revealed jsonb not null default '{}'::jsonb,
  spent integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (match_id, user_id, turn)
);
alter table public.match_hints enable row level security;
drop policy if exists "Players read own hints" on public.match_hints;
create policy "Players read own hints"
  on public.match_hints for select
  to authenticated
  using (auth.uid() = user_id);

-- ── 2. migrations_done → one_time_updates ──────────────────────────────
-- It records one-time data updates (the rating stretch). In this project
-- "migration" means only moving a database to another system.
do $$
begin
  if to_regclass('public.migrations_done') is not null and to_regclass('public.one_time_updates') is null then
    alter table public.migrations_done rename to one_time_updates;
    alter table public.one_time_updates rename constraint migrations_done_pkey to one_time_updates_pkey;
  end if;
end $$;
create table if not exists public.one_time_updates (
  id text primary key,
  done_at timestamptz not null default now()
);
alter table public.one_time_updates enable row level security;

-- ── 3. Redundant indexes ───────────────────────────────────────────────
drop index if exists public.idx_profiles_username;       -- same as profiles_username_key
drop index if exists public.idx_daily_tournaments_date;  -- same as daily_tournaments_date_key
drop index if exists public.poll_votes_poll_idx;         -- the primary key (poll, voter) already starts with poll
drop index if exists public.idx_friendships_status;      -- three values, never filtered on alone

-- ── 4. One index naming style: <table>_<columns>_idx ───────────────────
alter index if exists public.idx_friendships_requester rename to friendships_requester_idx;
alter index if exists public.idx_friendships_addressee rename to friendships_addressee_idx;
alter index if exists public.idx_guest_tokens_match rename to guest_tokens_match_idx;
alter index if exists public.franchise_lots_month rename to franchise_lots_month_idx;
alter index if exists public.franchise_lots_open rename to franchise_lots_open_slot_idx;
alter index if exists public.chat_match_idx rename to chat_messages_match_idx;
alter index if exists public.chat_group_idx rename to chat_messages_group_idx;

-- ── 5. Indexes for per-player lookups and account deletion ─────────────
-- Deleting an account cascades through these columns; without an index
-- each cascade scans the whole table.
create index if not exists match_bids_user_idx on public.match_bids (user_id);
create index if not exists match_hints_user_idx on public.match_hints (user_id);
create index if not exists matches_winner_idx on public.matches (winner_id) where winner_id is not null;
create index if not exists challenges_creator_idx on public.challenges (creator_id);
create index if not exists challenges_challenger_idx on public.challenges (challenger_id) where challenger_id is not null;
create index if not exists group_lists_user_idx on public.group_lists (user_id);
create index if not exists daily_tournaments_group_match_idx on public.daily_tournaments (group_match_id) where group_match_id is not null;
create index if not exists chat_messages_user_idx on public.chat_messages (user_id);
create index if not exists global_chat_user_idx on public.global_chat (user_id);
create index if not exists franchise_teams_user_idx on public.franchise_teams (user_id);
create index if not exists franchise_checkins_user_idx on public.franchise_checkins (user_id);
create index if not exists franchise_lots_claimed_by_idx on public.franchise_lots (claimed_by) where claimed_by is not null;
create index if not exists poll_votes_user_idx on public.poll_votes (user_id) where user_id is not null;

-- ── 6. What happens to a row when the player it points to is deleted ───
-- Challenges: the creator's go with them; a claimed one just loses its challenger.
alter table public.challenges drop constraint if exists challenges_creator_id_fkey;
alter table public.challenges
  add constraint challenges_creator_id_fkey foreign key (creator_id) references auth.users (id) on delete cascade;
alter table public.challenges drop constraint if exists challenges_challenger_id_fkey;
alter table public.challenges
  add constraint challenges_challenger_id_fkey foreign key (challenger_id) references auth.users (id) on delete set null;
-- A finished match keeps its result; the winner is just unset.
alter table public.matches drop constraint if exists matches_winner_id_fkey;
alter table public.matches
  add constraint matches_winner_id_fkey foreign key (winner_id) references public.profiles (id) on delete set null;
-- A tournament outlives its group match.
alter table public.daily_tournaments drop constraint if exists daily_tournaments_group_match_id_fkey;
alter table public.daily_tournaments
  add constraint daily_tournaments_group_match_id_fkey foreign key (group_match_id) references public.group_matches (id) on delete set null;

-- ── 7. Notifications: always have read and created_at; known types only ─
update public.in_app_notifications set read = false where read is null;
update public.in_app_notifications set created_at = now() where created_at is null;
alter table public.in_app_notifications alter column read set not null;
alter table public.in_app_notifications alter column created_at set not null;
alter table public.in_app_notifications drop constraint if exists in_app_notifications_type_valid;
-- "not valid": checked for new rows only, so an old row with another type can't fail this script.
alter table public.in_app_notifications
  add constraint in_app_notifications_type_valid
  check (type in ('match_invite', 'group_invite', 'your_turn', 'match_complete', 'challenge', 'challenge_available', 'friend_request', 'coins'))
  not valid;

-- ── 8. Friendships: one row per pair, whichever way round ──────────────
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

-- ── 9. Policies ────────────────────────────────────────────────────────
-- Duplicates of a broader policy.
drop policy if exists "Anyone can read ratings" on public.ratings;          -- same as "Ratings are public"
drop policy if exists "Users can read own profile" on public.profiles;      -- covered by "Anyone can read profiles"
-- Paths the app doesn't use. Notifications are marked read through
-- /api/notifications; friendships change only through the friend functions;
-- games are deleted only with the account.
drop policy if exists "Users update own notifications" on public.in_app_notifications;
drop policy if exists "users_can_send_requests" on public.friendships;
drop policy if exists "either_party_can_delete" on public.friendships;
drop policy if exists "Users can delete own games" on public.games;
-- One naming style: a sentence saying who may do what.
do $$
begin
  alter policy "users_see_own_friendships" on public.friendships rename to "Players read their own friendships";
exception when undefined_object or duplicate_object then null;
end $$;
do $$
begin
  alter policy "host_can_read_group" on public.group_matches rename to "Hosts read their group matches";
exception when undefined_object or duplicate_object then null;
end $$;

-- ── 10. Table privileges ───────────────────────────────────────────────
-- Supabase grants every privilege on new tables to anon and authenticated
-- and leaves RLS to refuse. The grants now say what the app actually does.
do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    -- Nobody but the server empties tables, adds triggers or references them.
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t);
    -- Signed-out visitors never write.
    execute format('revoke insert, update, delete on public.%I from anon', t);
    -- Signed-in players write only the tables listed below.
    if t not in ('games', 'profiles', 'challenges', 'chat_messages', 'global_chat') then
      execute format('revoke insert, update, delete on public.%I from authenticated', t);
    end if;
  end loop;
end $$;
-- What players write from the browser:
revoke update, delete on public.games from authenticated;          -- insert own games (until Phase 5.1)
revoke insert, delete on public.profiles from authenticated;       -- update own name, avatar, username, email setting
revoke delete on public.challenges from authenticated;             -- create, and claim (column grants from Phase 0)
revoke update, delete on public.chat_messages from authenticated;  -- send
revoke update, delete on public.global_chat from authenticated;    -- send

-- ── 11. Functions ──────────────────────────────────────────────────────
-- No callers left: Phase 0 moved coins and purchases to the server, and the
-- other three were never called. They stay in git history.
drop function if exists public.award_coins(integer);
drop function if exists public.purchase_pool(text, integer);
drop function if exists public.purchase_cosmetic(text, integer);
drop function if exists public.unlock_pools(text[]);
drop function if exists public.change_username(text);
drop function if exists public.get_mode_leaderboard(text, integer);
drop function if exists public.get_pvp_leaderboard(text, integer);

-- Signed-in only.
revoke execute on function public.send_friend_request(uuid) from public, anon;
revoke execute on function public.accept_friend_request(uuid) from public, anon;
revoke execute on function public.decline_friend_request(uuid) from public, anon;
revoke execute on function public.remove_friend(uuid) from public, anon;
revoke execute on function public.get_friends(uuid) from public, anon;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.decline_friend_request(uuid) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.get_friends(uuid) to authenticated;

-- Server only: GM titles (src/server/gmTitles.ts).
revoke execute on function public.get_player_title_stats(uuid) from public, anon, authenticated;
grant execute on function public.get_player_title_stats(uuid) to service_role;

-- Runs only as the signup trigger; nobody calls it directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ── 12. Notes on columns whose names mislead ───────────────────────────
comment on column public.daily_tournaments.date is
  'The tournament week, e.g. 2026-W48 (not a date). Kept as "date" until the tournament feature ships.';
comment on column public.profiles.email_notifications is
  'Daily and reminder emails. Defaults to true in production; unsubscribe links set it to false.';

commit;

notify pgrst, 'reload schema';
