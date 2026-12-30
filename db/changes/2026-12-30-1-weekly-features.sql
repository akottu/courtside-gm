-- The home page's weekly features (src/domain/progression/weeklyFeatures): one row per week, written by the bots job
-- (src/server/weeklyFeatures), read by everyone. Run BEFORE the deploy (the new home page and bots job read it).

begin;

create table if not exists public.weekly_features (
  week text primary key,
  features jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.weekly_features enable row level security;
revoke all on public.weekly_features from anon, authenticated;
grant select on public.weekly_features to anon, authenticated;
drop policy if exists "Anyone reads the weekly features" on public.weekly_features;
create policy "Anyone reads the weekly features"
  on public.weekly_features for select
  to anon, authenticated
  using (true);

commit;
