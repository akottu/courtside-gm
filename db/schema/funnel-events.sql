-- Funnel tracking (lib/track.ts → /api/track → this table; report at /admin/funnel).
-- Safe to run more than once.

create table if not exists public.funnel_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  vid text not null,               -- random id kept in the visitor's browser
  event text not null,             -- visit | came_back | draft_started | draft_finished | shared
  path text,
  props jsonb not null default '{}'::jsonb,
  device text                      -- phone | desktop
);

create index if not exists funnel_events_at_idx on public.funnel_events (at desc);
create index if not exists funnel_events_vid_idx on public.funnel_events (vid, at);

-- Locked down: only the server (service role) writes or reads it.
alter table public.funnel_events enable row level security;

-- Who can open /admin/funnel.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

-- ⬇ Put your own sign-in email between the quotes, then run.
insert into public.admins (user_id)
select id from auth.users where email = 'YOUR-EMAIL-HERE'
on conflict do nothing;
