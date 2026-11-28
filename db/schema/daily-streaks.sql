-- Daily streak tracking columns on profiles
alter table public.profiles
  add column if not exists streak_count integer not null default 0,
  add column if not exists streak_last_date date,
  add column if not exists best_streak integer not null default 0;

-- Function to update a user's daily streak after a game is saved.
-- Called from the game save API. Uses Eastern time for day boundaries.
create or replace function public.update_daily_streak(p_user_id uuid)
returns table (streak integer, is_new_day boolean, best integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_last date;
  v_streak integer;
  v_best integer;
  v_new_day boolean := false;
begin
  -- Use Eastern time for consistent day boundaries
  v_today := (now() at time zone 'America/New_York')::date;

  select p.streak_count, p.streak_last_date, p.best_streak
  into v_streak, v_last, v_best
  from public.profiles p
  where p.id = p_user_id;

  if v_last is null or v_last < v_today - interval '1 day' then
    -- Streak broken or first ever play: reset to 1
    v_streak := 1;
    v_new_day := true;
  elsif v_last = v_today - interval '1 day' then
    -- Consecutive day: increment
    v_streak := v_streak + 1;
    v_new_day := true;
  else
    -- Same day: no change (already counted today)
    v_new_day := false;
  end if;

  if v_new_day then
    if v_streak > v_best then
      v_best := v_streak;
    end if;
    update public.profiles
    set streak_count = v_streak,
        streak_last_date = v_today,
        best_streak = v_best
    where id = p_user_id;
  end if;

  return query select v_streak as streak, v_new_day as is_new_day, v_best as best;
end;
$$;

revoke all on function public.update_daily_streak(uuid) from public;
grant execute on function public.update_daily_streak(uuid) to authenticated;

-- Expose streak in the leaderboard (optional, for display)
-- No changes needed to get_leaderboard — streak shows on profile only.

notify pgrst, 'reload schema';
