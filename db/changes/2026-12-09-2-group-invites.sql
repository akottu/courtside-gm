-- Group invites (2026-12-09).
-- Run BEFORE deploying the code that writes group_matches.invited.
--
-- Who a group game's host (or a GM in its lobby) invited and who hasn't taken
-- a seat yet: [{id, name, declined?}], so the lobby shows who it's waiting on
-- and an invitee can decline. Written only by the server; read with the row
-- (peek_group returns it to an invitee who hasn't joined). Safe to re-run.

alter table public.group_matches add column if not exists invited jsonb not null default '[]'::jsonb;
