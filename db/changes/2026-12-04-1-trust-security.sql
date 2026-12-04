-- Trust and security: the database stops trusting the browser in a few more places.
--   * profiles: GM names 2-24 characters, usernames 2-24 lowercase letters and digits,
--     coins never below zero (existing rows are fixed first, see below); sign-up cuts a
--     long Google name to fit.
--   * challenges: a new challenge must be unclaimed.
--   * chat: only a game's players (and a group's host) write in its chat, and every
--     message carries the sender's own GM name, whatever the browser sends.
--   * get_friends: always the caller's own list.
--   * award_coins_server: refuses a negative amount.
--
-- Run right AFTER the deploy. The new code doesn't need any of this, and the old
-- code's chat and name screens are what these rules lock down. Before running, count
-- the rows the one-time fix will change (read-only):
--   select count(*) filter (where char_length(btrim(display_name)) not between 2 and 24
--                             or display_name <> btrim(display_name)) as names,
--          count(*) filter (where username !~ '^[a-z0-9]{2,24}$') as usernames,
--          count(*) filter (where coins < 0) as negative_coins
--   from public.profiles;

begin;

-- One-time fix of existing profiles, so the new checks hold for every row. A name is
-- trimmed and cut to 24 characters ("GM" when under 2). A username is lowercased,
-- stripped to letters and digits and cut to 24 ("gm" added when under 2); one that would
-- then match another player's gets part of its id instead. (A username isn't cleared:
-- a profile with no username is renamed at its next sign-in.) Negative coins become 0.
do $$
declare
  r record;
  candidate text;
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-04-profile-rules') then
    raise notice 'already done';
    return;
  end if;

  update public.profiles
  set display_name = case
    when char_length(rtrim(left(btrim(display_name), 24))) < 2 then 'GM'
    else rtrim(left(btrim(display_name), 24))
  end
  where display_name <> btrim(display_name) or char_length(display_name) not between 2 and 24;

  for r in select id, username from public.profiles where username !~ '^[a-z0-9]{2,24}$' order by created_at loop
    candidate := left(regexp_replace(lower(r.username), '[^a-z0-9]', '', 'g'), 24);
    if char_length(candidate) < 2 then
      candidate := candidate || 'gm';
    end if;
    if exists (select 1 from public.profiles p where p.username = candidate and p.id <> r.id) then
      candidate := left(candidate, 16) || left(replace(r.id::text, '-', ''), 8);
    end if;
    update public.profiles set username = candidate where id = r.id;
  end loop;

  update public.profiles set coins = 0 where coins < 0;

  insert into public.one_time_updates (id) values ('2026-12-04-profile-rules');
end
$$;

alter table public.profiles drop constraint if exists profiles_display_name_length;
alter table public.profiles add constraint profiles_display_name_length
  check (char_length(display_name) between 2 and 24);
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username ~ '^[a-z0-9]{2,24}$');
alter table public.profiles drop constraint if exists profiles_coins_not_negative;
alter table public.profiles add constraint profiles_coins_not_negative check (coins >= 0);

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
  first_part text := split_part(btrim(full_name), ' ', 1);
  last_part text := nullif(regexp_replace(btrim(full_name), '^\S+\s*', ''), '');
  display text := case
    when last_part is null then left(first_part, 24)
    else left(first_part, 21) || ' ' || upper(left(last_part, 1)) || '.'
  end;
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    case when char_length(display) < 2 then 'GM' else display end,
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop policy if exists "Signed-in users can create challenges" on public.challenges;
create policy "Signed-in users can create challenges"
  on public.challenges for insert
  -- A new challenge is unclaimed: nobody can be put down as having taken (and lost) it.
  with check (
    auth.uid() = creator_id
    and challenger_id is null
    and challenger_name is null
    and challenger_avatar is null
    and challenger_roster is null
    and challenger_series is null
    and challenger_team_rating is null
    and completed_at is null
  );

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
  );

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

create or replace function public.award_coins_server(uid uuid, amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Awards only add: a negative amount is a server bug, never a way to take coins.
  if amount < 0 then
    raise exception 'award_coins_server: amount must not be negative (got %)', amount using errcode = '22023';
  end if;
  update profiles set coins = coins + amount where id = uid;
end;
$$;

commit;
