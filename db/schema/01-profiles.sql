-- 01 Profiles: one row per account, created by the signup trigger.
-- Also: admins, the notifiable_users view, and public profile lookup.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'GM',
  avatar_url text,
  username text unique,
  gm_title text,
  gm_title_reason text,
  gm_title_basis text,
  gm_title_updated_at timestamptz,
  email_notifications boolean not null default true,
  coins integer not null default 200,
  purchased_pools text[] not null default '{}',
  purchased_cosmetics text[] not null default '{}',
  unlocked_pools text[] not null default '{}',
  streak_count integer not null default 0,
  streak_last_date date,
  best_streak integer not null default 0,
  created_at timestamptz not null default now()
);
comment on column public.profiles.email_notifications is
  'Daily and reminder emails. Defaults to true in production; unsubscribe links set it to false.';

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
-- Players edit only their name, avatar, username and email setting. Coins,
-- purchases, unlocks, streaks and titles change only on the server.
grant update (display_name, avatar_url, username, email_notifications) on public.profiles to authenticated;

drop policy if exists "Anyone can read profiles" on public.profiles;
create policy "Anyone can read profiles"
  on public.profiles for select
  using (true);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Signup: a profile named "First L." from the Google account.
-- (src/hooks/AuthContext.tsx then sets the short GM name, e.g. "anishk".)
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
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Public profile pages (/u/<username>).
create or replace function public.get_profile_by_username(uname text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  select json_build_object(
    'id', p.id,
    'display_name', p.display_name,
    'avatar_url', p.avatar_url,
    'username', p.username,
    'gm_title', p.gm_title,
    'gm_title_reason', p.gm_title_reason
  ) into result
  from profiles p
  where p.username = lower(trim(uname));
  return result;
end;
$$;
revoke all on function public.get_profile_by_username(text) from public, anon, authenticated;
grant execute on function public.get_profile_by_username(text) to anon, authenticated;

-- Who may open /admin pages (src/server/apiServer.ts requireAdmin). Server only.
-- Add someone with db/seed/admins.sql.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- Who gets email: players with email on and an address. Server only.
create or replace view public.notifiable_users as
select p.id, p.display_name, u.email
from public.profiles p
  join auth.users u on u.id = p.id
where p.email_notifications = true
  and u.email is not null;
revoke all on public.notifiable_users from anon, authenticated;
grant select on public.notifiable_users to service_role;
