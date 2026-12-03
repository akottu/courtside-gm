-- Runs after db/schema/ on the LOCAL test stack only (supabase/config.jsonc, db.seed.sql_paths).
-- db/schema/09-site.sql schedules a job that calls the production site every 10 minutes
-- (the bot tick). A local or test database must never call production, so remove it here.
select cron.unschedule(jobid) from cron.job where jobname = 'bot-tick';

-- Test players for the API tests (tests/helpers/localSupabase.ts newSignedInPlayer):
-- creating users through the sign-in service costs ~0.5 s each and overloads it when
-- hundreds of tests start at once; this inserts the same auth.users row it would
-- (the token columns must be '' rather than null, or the service can't read the user),
-- and the schema's trigger makes the profile as usual. Local stack only; server role only.
create or replace function public.local_test_new_player(full_name text default 'Test GM')
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into auth.users (
    instance_id, id, aud, role, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
    'player-' || gen_random_uuid() || '@example.test', now(),
    jsonb_build_object('full_name', full_name), '{"provider":"email","providers":["email"]}',
    now(), now(), '', '', '', '', '', '', '', ''
  )
  returning id;
$$;
revoke all on function public.local_test_new_player(text) from public, anon, authenticated;
grant execute on function public.local_test_new_player(text) to service_role;
