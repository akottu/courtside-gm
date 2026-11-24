-- ===========================================================================
-- Courtside GM — game modes, shot clocks and direct challenges for 1v1
-- Idempotent: safe to run more than once. Run in the Supabase SQL Editor.
-- ===========================================================================

-- Which rated mode a match is: standard, blacktop, full-gm, deficit, mystery.
-- Null on older matches, which are Standard.
alter table public.matches add column if not exists mode text;
do $$
begin
  alter table public.matches
    add constraint matches_mode_valid check (mode is null or mode in ('standard', 'blacktop', 'full-gm', 'deficit', 'mystery'));
exception
  when duplicate_object then null;
end $$;

-- Live games: seconds per bid (12, 24 or 45). Null means the 24s default.
alter table public.matches add column if not exists shot_clock integer;

-- Direct challenges: only this player may join, and they can decline.
alter table public.matches add column if not exists invitee_id uuid references public.profiles (id) on delete cascade;
create index if not exists matches_invitee_idx on public.matches (invitee_id) where status = 'waiting';

-- The challenged player can read the challenge (waiting matches already are
-- readable by any signed-in player; this keeps it explicit if that changes).
drop policy if exists "Players read own matches" on public.matches;
create policy "Players read own matches"
  on public.matches for select
  to authenticated
  using (auth.uid() = host_id or auth.uid() = guest_id or auth.uid() = invitee_id or status = 'waiting');

-- ---------------------------------------------------------------------------
-- Ratings are now per game mode, not per format. Fold each player's old
-- sealed / round-by-round / live ratings into one Standard rating: the
-- games-weighted average rating, with their wins and losses added up.
-- (Group ratings stay as they are; Playoff Run may become a rated mode later.)
-- ---------------------------------------------------------------------------
insert into public.ratings (user_id, format, rating, wins, losses, updated_at)
select
  user_id,
  'standard',
  round(sum(rating::numeric * greatest(wins + losses, 1)) / sum(greatest(wins + losses, 1)))::integer,
  sum(wins),
  sum(losses),
  max(updated_at)
from public.ratings
where format in ('sealed', 'rounds', 'live')
group by user_id
on conflict (user_id, format) do nothing;

notify pgrst, 'reload schema';
