-- Bot accounts for leaderboard backfill.
-- These are fake users that appear on daily/weekly standings when not enough
-- humans have played. Run once in the SQL editor.
--
-- The UUIDs are deterministic so the backfill API can reference them.

-- Insert minimal auth.users rows (Supabase auth requires these for the FK).
-- instance_id '00000000-0000-0000-0000-000000000000' is the standard default.
INSERT INTO auth.users (id, instance_id, role, aud, email, encrypted_password, email_confirmed_at, created_at, updated_at, confirmation_token, recovery_token)
VALUES
  ('b0100000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-marcusr@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-jalenw@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-tylerb@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-noahk@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-devonj@courtsidegm.local', '', now(), now(), now(), '', '')
ON CONFLICT (id) DO NOTHING;

-- Insert profiles with display names
INSERT INTO public.profiles (id, display_name, avatar_url)
VALUES
  ('b0100000-0000-0000-0000-000000000001', 'marcusr', null),
  ('b0100000-0000-0000-0000-000000000002', 'jalenw', null),
  ('b0100000-0000-0000-0000-000000000003', 'tylerb', null),
  ('b0100000-0000-0000-0000-000000000004', 'noahk', null),
  ('b0100000-0000-0000-0000-000000000005', 'devonj', null)
ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;
