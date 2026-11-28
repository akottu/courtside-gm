-- The home page's daily poll ("Which mode do you like better?").
-- One row per person per poll: voter is the account id, or "v:<browser id>"
-- for someone signed out. Bots don't write rows; they're added on display.
-- Run once in the SQL editor.

create table if not exists public.poll_votes (
  poll text not null,                 -- the poll's Eastern day, e.g. '2026-11-26'
  voter text not null,                -- account id, or 'v:' || browser id
  user_id uuid references auth.users (id) on delete set null,
  choice smallint not null check (choice in (0, 1)),
  at timestamptz not null default now(),
  primary key (poll, voter)
);
create index if not exists poll_votes_poll_idx on public.poll_votes (poll);

-- Server-only: RLS on with no policies, so browsers can't read or write it.
alter table public.poll_votes enable row level security;

notify pgrst, 'reload schema';
