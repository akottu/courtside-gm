-- Runs after db/schema/ on the LOCAL test stack only (supabase/config.jsonc, db.seed.sql_paths).
-- db/schema/09-site.sql schedules a job that calls the production site every 10 minutes
-- (the bot tick). A local or test database must never call production, so remove it here.
select cron.unschedule(jobid) from cron.job where jobname = 'bot-tick';
