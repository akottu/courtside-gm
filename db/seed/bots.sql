-- Bot accounts: ten fake GMs that fill leaderboards and play like people
-- (src/domain/pvp/bots.ts, src/server/botTick.ts). Their ids are fixed because the code lists
-- them. Each needs an auth.users row for the profiles foreign key.
-- Safe to re-run.

insert into auth.users (id, instance_id, role, aud, email, encrypted_password, email_confirmed_at, created_at, updated_at, confirmation_token, recovery_token)
values
  ('b0100000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-marcusr@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-jalenw@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-tylerb@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-noahk@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-devonj@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-isaiahp@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-coltonm@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-andrer@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-gabeh@courtsidegm.local', '', now(), now(), now(), '', ''),
  ('b0100000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bot-treyd@courtsidegm.local', '', now(), now(), now(), '', '')
on conflict (id) do nothing;

insert into public.profiles (id, display_name, avatar_url)
values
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
on conflict (id) do update set display_name = excluded.display_name;
