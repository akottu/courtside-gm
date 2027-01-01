-- 06 Social: friends, "beat my lineup" challenges, chat and in-app
-- notifications. Needs 04 (matches) and 05 (groups) for match chat.

-- Friendships change only through the functions below, which check the caller.
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
create index if not exists friendships_requester_idx on public.friendships (requester_id);
create index if not exists friendships_addressee_idx on public.friendships (addressee_id);
-- One row per pair, whichever way round.
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;
grant select on public.friendships to anon, authenticated;
drop policy if exists "Players read their own friendships" on public.friendships;
create policy "Players read their own friendships"
  on public.friendships for select
  using (requester_id = auth.uid() or addressee_id = auth.uid());

create or replace function public.send_friend_request(target_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  existing friendships%rowtype;
  result friendships%rowtype;
begin
  if me is null then return json_build_object('error', 'Not signed in'); end if;
  if me = target_id then return json_build_object('error', 'Cannot friend yourself'); end if;
  select * into existing from friendships
    where (requester_id = me and addressee_id = target_id)
       or (requester_id = target_id and addressee_id = me)
    limit 1;
  if existing.id is not null then
    -- They already asked you: this accepts.
    if existing.requester_id = target_id and existing.status = 'pending' then
      update friendships set status = 'accepted', updated_at = now()
        where id = existing.id returning * into result;
      return json_build_object('status', 'accepted', 'id', result.id);
    end if;
    -- A declined request can be sent again.
    if existing.status = 'declined' then
      update friendships set status = 'pending', requester_id = me, addressee_id = target_id, updated_at = now()
        where id = existing.id returning * into result;
      return json_build_object('status', 'pending', 'id', result.id);
    end if;
    return json_build_object('status', existing.status, 'id', existing.id);
  end if;
  insert into friendships (requester_id, addressee_id, status)
    values (me, target_id, 'pending') returning * into result;
  return json_build_object('status', 'pending', 'id', result.id);
end;
$$;

create or replace function public.accept_friend_request(friendship_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  f friendships%rowtype;
begin
  select * into f from friendships where id = friendship_id;
  if f.id is null then return json_build_object('error', 'Not found'); end if;
  if f.addressee_id <> me then return json_build_object('error', 'Not your request'); end if;
  if f.status <> 'pending' then return json_build_object('error', 'Already handled'); end if;
  update friendships set status = 'accepted', updated_at = now() where id = friendship_id;
  return json_build_object('status', 'accepted');
end;
$$;

create or replace function public.decline_friend_request(friendship_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  f friendships%rowtype;
begin
  select * into f from friendships where id = friendship_id;
  if f.id is null then return json_build_object('error', 'Not found'); end if;
  if f.addressee_id <> me then return json_build_object('error', 'Not your request'); end if;
  update friendships set status = 'declined', updated_at = now() where id = friendship_id;
  return json_build_object('status', 'declined');
end;
$$;

create or replace function public.remove_friend(friendship_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  f friendships%rowtype;
begin
  select * into f from friendships where id = friendship_id;
  if f.id is null then return json_build_object('error', 'Not found'); end if;
  if f.requester_id <> me and f.addressee_id <> me then
    return json_build_object('error', 'Not your friendship');
  end if;
  delete from friendships where id = friendship_id;
  return json_build_object('status', 'removed');
end;
$$;

-- The signed-in player's friends and requests, with names and titles. Always the
-- caller's own list: for_user is ignored (kept so the function's signature doesn't change).
create or replace function public.get_friends(for_user uuid default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  result json;
begin
  select json_agg(row_to_json(t)) into result from (
    select
      f.id as friendship_id, f.status, f.requester_id, f.addressee_id, f.created_at,
      case when f.requester_id = uid then f.addressee_id else f.requester_id end as friend_id,
      p.display_name, p.avatar_url, p.gm_title
    from friendships f
    join profiles p on p.id = case when f.requester_id = uid then f.addressee_id else f.requester_id end
    where (f.requester_id = uid or f.addressee_id = uid)
    order by f.status asc, f.updated_at desc
  ) t;
  return coalesce(result, '[]'::json);
end;
$$;

revoke all on function public.send_friend_request(uuid) from public, anon, authenticated;
revoke all on function public.accept_friend_request(uuid) from public, anon, authenticated;
revoke all on function public.decline_friend_request(uuid) from public, anon, authenticated;
revoke all on function public.remove_friend(uuid) from public, anon, authenticated;
revoke all on function public.get_friends(uuid) from public, anon, authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.decline_friend_request(uuid) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.get_friends(uuid) to authenticated;

-- "Beat my lineup": a saved draft anyone can try to beat (src/domain/pvp/lineupChallenge). A guest's challenge has no
-- creator account. The server writes both tables (/api/challenges, src/server/lineupChallenges.ts); anyone reads them.
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references auth.users (id) on delete cascade,
  creator_name text not null,
  creator_avatar text,
  category text not null,
  pool jsonb not null,
  creator_roster jsonb not null,
  creator_series jsonb not null,
  creator_team_rating numeric not null,
  created_at timestamptz not null default now()
);
create index if not exists challenges_creator_idx on public.challenges (creator_id);

alter table public.challenges enable row level security;
revoke all on public.challenges from anon, authenticated;
grant select on public.challenges to anon, authenticated;

drop policy if exists "Anyone can read challenges" on public.challenges;
create policy "Anyone can read challenges"
  on public.challenges for select
  using (true);

-- Each try at a challenge: many people can take one link. A signed-in player's one try counts (the first); a
-- guest's has no account. Deleting an account keeps its tries as "Deleted GM" (the account delete route).
create table if not exists public.challenge_attempts (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null,
  avatar text,
  roster jsonb not null,
  series jsonb not null,
  team_rating numeric not null,
  created_at timestamptz not null default now(),
  constraint challenge_attempts_name_length check (char_length(name) between 1 and 24)
);
create index if not exists challenge_attempts_challenge_id_idx on public.challenge_attempts (challenge_id, created_at);
create index if not exists challenge_attempts_user_id_idx on public.challenge_attempts (user_id) where user_id is not null;
create unique index if not exists challenge_attempts_challenge_id_user_id_idx
  on public.challenge_attempts (challenge_id, user_id) where user_id is not null;

alter table public.challenge_attempts enable row level security;
revoke all on public.challenge_attempts from anon, authenticated;
grant select on public.challenge_attempts to anon, authenticated;

drop policy if exists "Anyone can read challenge attempts" on public.challenge_attempts;
create policy "Anyone can read challenge attempts"
  on public.challenge_attempts for select
  using (true);

-- Chat inside a head-to-head match or a group.
-- display_name is the sender's GM name, set here (chat_name_from_profile), whatever the browser sends.
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references public.matches (id) on delete cascade,
  group_id uuid references public.group_matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  display_name text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  team smallint,                       -- Tag Team: a team-only message (0 or 1); null for everyone
  constraint chat_team_valid check (team is null or (group_id is not null and team in (0, 1))),
  constraint chat_one_parent check (
    (match_id is not null and group_id is null) or (match_id is null and group_id is not null)
  )
);
create index if not exists chat_messages_match_idx on public.chat_messages (match_id, created_at) where match_id is not null;
create index if not exists chat_messages_group_idx on public.chat_messages (group_id, created_at) where group_id is not null;
create index if not exists chat_messages_user_idx on public.chat_messages (user_id);

alter table public.chat_messages enable row level security;
revoke all on public.chat_messages from anon, authenticated;
grant select on public.chat_messages to anon, authenticated;
grant insert on public.chat_messages to authenticated;
drop policy if exists "Anyone can read chat" on public.chat_messages;
create policy "Anyone can read chat"
  on public.chat_messages for select
  -- A Tag Team's team chat is for that team only.
  using (team is null or public.is_group_team_member(group_id, team));
drop policy if exists "Users can send chat" on public.chat_messages;
drop policy if exists "Players send chat in their own games" on public.chat_messages;
create policy "Players send chat in their own games"
  on public.chat_messages for insert
  to authenticated
  -- Anyone can read a game's chat; only its players (and a group's host) can write in it.
  with check (
    auth.uid() = user_id
    and (
      (match_id is not null and exists (
        select 1 from public.matches m where m.id = match_id and auth.uid() in (m.host_id, m.guest_id)
      ))
      or (group_id is not null and (
        public.is_group_member(group_id)
        or exists (select 1 from public.group_matches g where g.id = group_id and g.host_id = auth.uid())
      ))
    )
    and (team is null or public.is_group_team_member(group_id, team))
  );

-- The site-wide chat. user_name is the sender's GM name, set here (chat_name_from_profile).
create table if not exists public.global_chat (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_name text not null default 'Anonymous',
  message text not null check (char_length(message) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists global_chat_created_idx on public.global_chat (created_at desc);
create index if not exists global_chat_user_idx on public.global_chat (user_id);

alter table public.global_chat enable row level security;
revoke all on public.global_chat from anon, authenticated;
grant select on public.global_chat to anon, authenticated;
grant insert on public.global_chat to authenticated;
drop policy if exists "Anyone can read chat" on public.global_chat;
create policy "Anyone can read chat"
  on public.global_chat for select
  using (true);
drop policy if exists "Users can send messages" on public.global_chat;
create policy "Users can send messages"
  on public.global_chat for insert
  with check (auth.uid() = user_id);

-- A chat message carries its sender's GM name from their profile, not the name the browser
-- sent: nobody can post as someone else. Runs as a trigger only (no execute grants).
create or replace function public.chat_name_from_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  gm_name text := (select p.display_name from public.profiles p where p.id = new.user_id);
begin
  if tg_table_name = 'global_chat' then
    new.user_name := coalesce(gm_name, 'Anonymous');
  else
    new.display_name := coalesce(gm_name, 'GM');
  end if;
  return new;
end;
$$;
revoke all on function public.chat_name_from_profile() from public, anon, authenticated;
drop trigger if exists chat_messages_name_from_profile on public.chat_messages;
create trigger chat_messages_name_from_profile
  before insert on public.chat_messages
  for each row execute function public.chat_name_from_profile();
drop trigger if exists global_chat_name_from_profile on public.global_chat;
create trigger global_chat_name_from_profile
  before insert on public.global_chat
  for each row execute function public.chat_name_from_profile();

-- The bell menu. Written by the server (src/server/notify.ts); marked read through
-- /api/notifications. Players read their own.
create table if not exists public.in_app_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,                           -- a same-site path, e.g. /match/<id>
  read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.in_app_notifications drop constraint if exists in_app_notifications_type_valid;
alter table public.in_app_notifications add constraint in_app_notifications_type_valid check (
  type in ('match_invite', 'group_invite', 'your_turn', 'match_complete', 'challenge', 'challenge_available', 'friend_request', 'coins', 'franchise')
);
create index if not exists in_app_notifications_user_idx on public.in_app_notifications (user_id, read, created_at desc);

alter table public.in_app_notifications enable row level security;
revoke all on public.in_app_notifications from anon, authenticated;
grant select on public.in_app_notifications to anon, authenticated;
drop policy if exists "Users read own notifications" on public.in_app_notifications;
create policy "Users read own notifications"
  on public.in_app_notifications for select
  using (auth.uid() = user_id);

-- Who invited whom, from an invite link (courtsidegm.com/?ref=<username>).
-- Server only: /api/account/referral records it once, for a new account;
-- src/server/referrals.ts pays both players when the new one finishes a game.
create table if not exists public.referrals (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_id <> referrer_id)
);
create index if not exists referrals_referrer_id_idx on public.referrals (referrer_id);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;
