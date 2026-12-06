-- The AI GMs now run from GitHub Actions (.github/workflows/bots.yml) instead of a
-- database job that called the site every 10 minutes: the bots' CPU time on the site
-- went over the host's free allowance and got the site paused.
--
-- Run AFTER the deploy that adds the GitHub Actions bots (or any time once that
-- workflow is running): until then this job is what keeps the bots playing.

begin;

select cron.unschedule(jobid) from cron.job where jobname = 'bot-tick';

commit;
