-- Ratings for every mode: the four other daily puzzles (Beat the Number,
-- Starting Five Grid, Connections, Higher or Lower) are rated like Perfect
-- Team's, and solo Gauntlet rounds like any CPU game ('solo-gauntlet').
--
-- Run BEFORE the deploy (the routes call record_rated_puzzle).

begin;

-- A rated try at another daily puzzle (src/domain/modes/dailyRatings.ts:
-- Beat the Number, Starting Five Grid, Connections, Higher or Lower), the same
-- way as record_puzzle_attempt but moving the player's rating in p_format.
-- Puzzle ids are '<format>:<day>'. False, changing nothing, if this player
-- already has a rated try at this puzzle.
create or replace function public.record_rated_puzzle(
  p_format text,
  p_user uuid,
  p_puzzle text,
  p_picks integer[],
  p_score real,
  p_result real,
  p_rating_before integer,
  p_change integer,
  p_puzzle_start integer,
  p_puzzle_before integer,
  p_puzzle_change integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.puzzle_attempts
    (user_id, puzzle_id, picks, score, result, rating_before, rating_change, puzzle_rating_before)
  values (p_user, p_puzzle, p_picks, p_score, p_result, p_rating_before, p_change, p_puzzle_before)
  on conflict (user_id, puzzle_id) do nothing;
  if not found then
    return false;
  end if;

  insert into public.ratings (user_id, format, rating, wins, losses, updated_at)
  values (p_user, p_format, 1000 + p_change,
          case when p_result = 1 then 1 else 0 end, case when p_result = 0 then 1 else 0 end, now())
  on conflict (user_id, format) do update
    set rating = public.ratings.rating + p_change,
        wins = public.ratings.wins + case when p_result = 1 then 1 else 0 end,
        losses = public.ratings.losses + case when p_result = 0 then 1 else 0 end,
        updated_at = now();

  insert into public.puzzle_ratings (puzzle_id, rating, plays, wins, draws, losses, updated_at)
  values (p_puzzle, p_puzzle_start + p_puzzle_change, 1,
          case when p_result = 1 then 1 else 0 end, case when p_result = 0.5 then 1 else 0 end,
          case when p_result = 0 then 1 else 0 end, now())
  on conflict (puzzle_id) do update
    set rating = public.puzzle_ratings.rating + p_puzzle_change,
        plays = public.puzzle_ratings.plays + 1,
        wins = public.puzzle_ratings.wins + case when p_result = 1 then 1 else 0 end,
        draws = public.puzzle_ratings.draws + case when p_result = 0.5 then 1 else 0 end,
        losses = public.puzzle_ratings.losses + case when p_result = 0 then 1 else 0 end,
        updated_at = now();
  return true;
end
$$;
revoke all on function public.record_rated_puzzle(text, uuid, text, integer[], real, real, integer, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.record_rated_puzzle(text, uuid, text, integer[], real, real, integer, integer, integer, integer, integer)
  to service_role;

-- The CPU levels' ratings in solo Gauntlet start where Standard's are now.
insert into public.cpu_ratings (mode, tier, rating)
select 'solo-gauntlet', tier, rating from public.cpu_ratings where mode = 'standard'
on conflict do nothing;

commit;
