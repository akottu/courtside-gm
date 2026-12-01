-- Call the bot tick from the database every 10 minutes (pg_cron + pg_net).
--
-- Why: the GitHub Action meant to call it every half hour only runs a few
-- times a day (GitHub delays and drops scheduled runs), and Vercel's free
-- crons run once a day, so the AI GMs only played when a visitor's browser
-- happened to ping. With this they play the day's schedule (about 170 games
-- against the CPU and 40 against each other) whether or not anyone is on.
--
-- Run after the deploy (either order works; the new tick just has more to do).
-- Check after 10 minutes:
--   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
--   select status_code, created from net._http_response order by created desc limit 5;
-- To stop it: select cron.unschedule('bot-tick');

begin;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'bot-tick',
  '*/10 * * * *',
  $$ select net.http_get(url := 'https://www.courtsidegm.com/api/bots/tick?schedule=1', timeout_milliseconds := 60000); $$
);

commit;
