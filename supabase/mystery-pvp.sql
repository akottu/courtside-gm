-- ===========================================================================
-- Courtside GM — Mystery mode head-to-head
-- Idempotent: safe to run more than once. Run in the Supabase SQL Editor.
--
-- While a Mystery match is in progress, the match row players can read holds
-- a masked draft (no names or ratings for the player up for bid or anyone
-- still to come). The real draft lives here, one row per match version,
-- written only by the server. Inserting the next version's row doubles as the
-- lock for that move: two racing writes can't both insert it.
-- ===========================================================================

create table if not exists public.match_secret_states (
  match_id uuid not null references public.matches (id) on delete cascade,
  version integer not null,
  state jsonb not null,
  created_at timestamptz not null default now(),
  primary key (match_id, version)
);

-- No policies at all: server only.
alter table public.match_secret_states enable row level security;

-- Hints a player bought about the player up for bid on one turn. Only the
-- buyer can read them; the server writes them.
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

notify pgrst, 'reload schema';
