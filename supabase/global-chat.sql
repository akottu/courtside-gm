-- Global chat messages
create table if not exists global_chat (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  user_name text not null default 'Anonymous',
  message text not null check (char_length(message) between 1 and 500),
  created_at timestamptz not null default now()
);

-- Index for fetching recent messages
create index if not exists global_chat_created_idx on global_chat (created_at desc);

-- Auto-delete messages older than 7 days (run via cron or manual cleanup)
-- For now we'll just keep the last 200 messages per query.

-- RLS: anyone can read, authenticated users can insert their own
alter table global_chat enable row level security;

create policy "Anyone can read chat" on global_chat for select using (true);
create policy "Users can send messages" on global_chat for insert
  with check (auth.uid() = user_id);

-- Enable realtime
alter publication supabase_realtime add table global_chat;
