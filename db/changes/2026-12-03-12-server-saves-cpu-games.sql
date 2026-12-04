-- CPU games are saved by the server (POST /api/games), which refuses a mode the
-- player hasn't opened and keeps the rating columns for itself. The browser
-- loses its insert on public.games.
-- Run AFTER the deploy: until then the live site still saves games from the browser.
begin;

revoke insert on public.games from authenticated;
drop policy if exists "Users can insert own games" on public.games;

commit;
