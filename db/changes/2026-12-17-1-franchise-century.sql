-- The Triple Digits: a Franchise team that reaches 100 power is marked (franchise_teams.century_at, first time each
-- month), paid a prize, and everyone else in the league is told (a 'franchise' bell notification).
--
-- Run BEFORE the deploy: the new code writes century_at and sends 'franchise' notifications. (Run after, claims
-- still work; Triple Digits just isn't marked until it's run.)

begin;

alter table public.franchise_teams add column if not exists century_at timestamptz;

alter table public.in_app_notifications drop constraint if exists in_app_notifications_type_valid;
alter table public.in_app_notifications add constraint in_app_notifications_type_valid check (
  type in ('match_invite', 'group_invite', 'your_turn', 'match_complete', 'challenge', 'challenge_available', 'friend_request', 'coins', 'franchise')
) not valid; -- as before: checked for new rows only (db/DESIGN.md)

commit;
