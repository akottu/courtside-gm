-- Chat messages for head-to-head matches and group drafts.
-- Uses Supabase Realtime (postgres_changes) for live updates.

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  -- Either match_id or group_id is set, never both.
  match_id uuid references public.matches (id) on delete cascade,
  group_id uuid references public.group_matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  display_name text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  constraint chat_one_parent check (
    (match_id is not null and group_id is null) or
    (match_id is null and group_id is not null)
  )
);

create index if not exists chat_match_idx on public.chat_messages (match_id, created_at) where match_id is not null;
create index if not exists chat_group_idx on public.chat_messages (group_id, created_at) where group_id is not null;

alter table public.chat_messages enable row level security;

-- Anyone signed in can read chat messages (participants and spectators).
drop policy if exists "Anyone can read chat" on public.chat_messages;
create policy "Anyone can read chat"
  on public.chat_messages for select
  using (true);

-- Users can insert their own messages.
drop policy if exists "Users can send chat" on public.chat_messages;
create policy "Users can send chat"
  on public.chat_messages for insert
  with check (auth.uid() = user_id);

-- Enable realtime for this table.
alter publication supabase_realtime add table public.chat_messages;
