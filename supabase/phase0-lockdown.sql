-- Phase 0, part B: lock down the database.
--
-- Run this AFTER the Phase 0 code is deployed to production. Before that,
-- the live site still awards coins and handles purchases from the browser,
-- and this script would break them.
--
-- Written from the production audit of 2026-11-25 (policies, grants and
-- functions as they actually are, not as the older scripts say). Safe to
-- re-run. Runs as one transaction: if any statement fails, nothing changes.

begin;

-- ── 1. Coins and purchases: server only ─────────────────────────────────
-- Anyone (even signed-out visitors) could call these and give themselves
-- coins, buy anything at any price, or unlock any pool. The server now does
-- all of this through /api/games/rewards, /api/purchase and /api/pools/sync.
revoke execute on function public.award_coins(integer) from public, anon, authenticated;
revoke execute on function public.award_coins_server(uuid, integer) from public, anon, authenticated;
revoke execute on function public.purchase_pool(text, integer) from public, anon, authenticated;
revoke execute on function public.purchase_cosmetic(text, integer) from public, anon, authenticated;
revoke execute on function public.unlock_pools(text[]) from public, anon, authenticated;
revoke execute on function public.update_daily_streak(uuid) from public, anon, authenticated;
grant execute on function public.award_coins_server(uuid, integer) to service_role;
grant execute on function public.update_daily_streak(uuid) to service_role;

-- ── 2. Profiles: players may edit only their own name, avatar and email setting
-- "Users can update own profile" allowed every column, including coins,
-- purchases, unlocks, streaks and titles. RLS still limits players to their
-- own row; these grants limit which columns.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_url, email_notifications, username) on public.profiles to authenticated;

-- Profiles are created by the signup trigger (handle_new_user). A direct
-- insert could create a profile with any coin balance.
drop policy if exists "Users can insert own profile" on public.profiles;
revoke insert on public.profiles from anon, authenticated;

-- ── 3. Daily tournaments: written only by the server ────────────────────
-- Any signed-in player could edit any tournament, and anyone could insert
-- one. The server uses the service role, which bypasses RLS anyway.
drop policy if exists "Auth users can update tournaments" on public.daily_tournaments;
drop policy if exists "Service role can insert tournaments" on public.daily_tournaments;

-- ── 4. Challenges: claiming may only fill in the challenger's side ──────
-- The claim policy let the claimer change any column, including the
-- creator's roster and score.
revoke update on public.challenges from anon, authenticated;
grant update (
  challenger_id,
  challenger_name,
  challenger_avatar,
  challenger_roster,
  challenger_series,
  challenger_team_rating,
  completed_at
) on public.challenges to authenticated;

-- ── 5. Friendships: changes only through the friend functions ──────────
-- The update policy had no check, so a requester could accept their own
-- request. accept/decline/remove_friend already verify the caller.
drop policy if exists "addressee_can_update" on public.friendships;

-- ── 6. Round-by-round group bids: players read only their own ──────────
-- Production let anyone read every live bid ("using true"), so a player
-- could see the others' bids before the reveal. The app only ever reads
-- the player's own bid; guests go through the server.
drop policy if exists "Members read round bids" on public.group_round_bids;
drop policy if exists "Members read their own round bids" on public.group_round_bids;
create policy "Members read their own round bids"
  on public.group_round_bids for select
  using (user_id = (auth.uid())::text);

-- ── 7. Pin the search path of functions that run with owner rights ─────
-- Without a fixed search path, a SECURITY DEFINER function could be tricked
-- into using a look-alike table. These functions use unqualified table
-- names in the public schema, so the path is pinned to public.
alter function public.award_coins(integer) set search_path = public;
alter function public.award_coins_server(uuid, integer) set search_path = public;
alter function public.purchase_pool(text, integer) set search_path = public;
alter function public.purchase_cosmetic(text, integer) set search_path = public;
alter function public.unlock_pools(text[]) set search_path = public;
alter function public.change_username(text) set search_path = public;
alter function public.get_profile_by_username(text) set search_path = public;
alter function public.get_mode_leaderboard(text, integer) set search_path = public;
alter function public.get_friends(uuid) set search_path = public;
alter function public.send_friend_request(uuid) set search_path = public;
alter function public.accept_friend_request(uuid) set search_path = public;
alter function public.decline_friend_request(uuid) set search_path = public;
alter function public.remove_friend(uuid) set search_path = public;

commit;
