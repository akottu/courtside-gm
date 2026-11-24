-- ===========================================================================
-- Courtside GM — five more bot accounts (10 in all; see lib/bots.ts)
-- Idempotent: safe to run more than once. Run in the Supabase SQL Editor.
-- The first five are in bot-profiles.sql; this adds the rest and makes sure
-- all ten have profiles.
-- ===========================================================================

INSERT INTO auth.users (id, instance_id, role, aud, email, encrypted_password, email_confirmed_at, created_at, updated_at, confirmation_token, recovery_token)
VALUES
  ('b0100000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-isaiahp@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-coltonm@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-andrer@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-gabeh@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-treyd@courtsidegm.local', '', now(), now(), now(), '', '')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, display_name, avatar_url)
VALUES
  ('b0100000-0000-0000-0000-000000000001', 'marcusr', null),
  ('b0100000-0000-0000-0000-000000000002', 'jalenw', null),
  ('b0100000-0000-0000-0000-000000000003', 'tylerb', null),
  ('b0100000-0000-0000-0000-000000000004', 'noahk', null),
  ('b0100000-0000-0000-0000-000000000005', 'devonj', null),
  ('b0100000-0000-0000-0000-000000000006', 'isaiahp', null),
  ('b0100000-0000-0000-0000-000000000007', 'coltonm', null),
  ('b0100000-0000-0000-0000-000000000008', 'andrer', null),
  ('b0100000-0000-0000-0000-000000000009', 'gabeh', null),
  ('b0100000-0000-0000-0000-000000000010', 'treyd', null)
ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;
