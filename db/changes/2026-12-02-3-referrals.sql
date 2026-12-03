-- Invite links: who invited whom, so both players get coins when the new
-- player finishes a game. Server only (RLS on, no policies, no grants).
--
-- Run BEFORE the deploy (the new /api/account/referral route and the game
-- rewards read this table).

begin;

create table if not exists public.referrals (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_id <> referrer_id)
);
create index if not exists referrals_referrer_id_idx on public.referrals (referrer_id);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;

commit;
