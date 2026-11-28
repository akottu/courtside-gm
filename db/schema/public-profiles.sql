-- Allow anyone signed in to read any profile (for public profile pages).
-- The existing "Users can read own profile" policy stays; this adds a broader one.
drop policy if exists "Anyone can read profiles" on public.profiles;
create policy "Anyone can read profiles"
  on public.profiles for select
  using (true);

-- Allow anyone signed in to read any user's games (for public profile pages).
drop policy if exists "Anyone can read games" on public.games;
create policy "Anyone can read games"
  on public.games for select
  using (true);

-- Allow anyone signed in to read ratings (for public profile pages).
drop policy if exists "Anyone can read ratings" on public.ratings;
create policy "Anyone can read ratings"
  on public.ratings for select
  using (true);
