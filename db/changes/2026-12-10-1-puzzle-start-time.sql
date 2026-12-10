-- 2026-12-10: start_puzzle returns the first opening, so the puzzle page's
-- clock counts from the same moment the day board times from.
-- Run after the deploy or before it: the page treats an empty answer (the old
-- function) as "count from when this page opened".
drop function if exists public.start_puzzle(text);
create function public.start_puzzle(p_format text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text;
  v_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if p_format is null or p_format not in ('perfect-team', 'higher-lower', 'beat-the-number', 'rescue-job') then
    raise exception 'Not a daily puzzle: %', p_format using errcode = '22023';
  end if;
  v_id := p_format || ':' || to_char(now() at time zone 'America/New_York', 'YYYY-MM-DD');
  insert into public.puzzle_starts (user_id, puzzle_id)
  values (auth.uid(), v_id)
  on conflict do nothing;
  select s.started_at into v_at from public.puzzle_starts s where s.user_id = auth.uid() and s.puzzle_id = v_id;
  return v_at;
end;
$$;
revoke all on function public.start_puzzle(text) from public, anon, authenticated;
grant execute on function public.start_puzzle(text) to authenticated;
