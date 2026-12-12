-- Practice kits: every account wears a default in every slot, and photos are gone
-- (src/domain/progression/practiceKits.ts). An account's look (profiles.avatar_url)
-- gains its kit, "d": one of eight, drawn at random, so every slot it hasn't chosen
-- wears that kit's default.
--
-- 1. New accounts: the signup trigger draws a kit instead of copying the sign-in photo.
-- 2. One-time fill: every profile without a kit gets one. A photo, "none" or no picture
--    becomes the kit's pinny (the picture is dropped); a jersey is kept, and so is
--    everything else already chosen.
--
-- Run AFTER the deploy: the old code shows a dropped photo as initials.
--
-- Before running (read-only):
--   select count(*) from public.profiles where avatar_url is null or avatar_url not like 'style:%"d":%';

begin;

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
  -- A new account wears a practice kit, drawn at random (src/domain/progression/practiceKits.ts),
  -- in every slot. The sign-in photo is never used.
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    case when char_length(display) < 2 then 'GM' else display end,
    'style:' || json_build_object(
      'd', (array['fog', 'tan', 'ochre', 'brick', 'plum', 'harbor', 'pine', 'moss'])[1 + floor(random() * 8)::int]
    )::text
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

do $$
declare
  kits text[] := array['fog', 'tan', 'ochre', 'brick', 'plum', 'harbor', 'pine', 'moss'];
begin
  if exists (select 1 from public.one_time_updates where id = '2026-12-12-practice-kits') then
    raise notice 'already done';
    return;
  end if;

  update public.profiles p
  set avatar_url = 'style:' || (
    case
      when p.avatar_url like 'style:%' then
        -- Keep what's chosen; drop a picture that isn't a jersey (a photo or "none").
        (substr(p.avatar_url, 7)::jsonb
          - (case when coalesce(substr(p.avatar_url, 7)::jsonb ->> 'a', '') like 'jersey:%' then '' else 'a' end))
      when p.avatar_url like 'jersey:%' then jsonb_build_object('a', p.avatar_url)
      else '{}'::jsonb
    end
    || jsonb_build_object('d', kits[1 + floor(random() * 8)::int])
  )::text
  where case
    when p.avatar_url like 'style:%' then not (substr(p.avatar_url, 7)::jsonb ? 'd')
    else true
  end;

  insert into public.one_time_updates (id) values ('2026-12-12-practice-kits');
end $$;

commit;

-- Afterwards, profiles still without a kit (read-only; expect 0):
--   select count(*) from public.profiles where avatar_url is null or avatar_url not like 'style:%"d":%';
