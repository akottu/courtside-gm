-- Make an account an admin (can open /admin pages).
--
-- Replace the email in the SQL Editor before running. Don't commit a real
-- email here. Safe to re-run.

insert into public.admins (user_id)
select id from auth.users where email = 'REPLACE-WITH-ADMIN-EMAIL'
on conflict do nothing;

-- Check: should return one row.
select a.user_id, u.email from public.admins a join auth.users u on u.id = a.user_id;
