-- Host-only group drafts: host can create a group without taking a seat,
-- kick members from the lobby, and set a custom sealed-list deadline.

-- 1. Add host_plays column (true = host is a GM, false = host is spectator)
ALTER TABLE group_matches
  ADD COLUMN IF NOT EXISTS host_plays boolean NOT NULL DEFAULT true;

-- 2. Add custom_deadline column (ISO timestamp; overrides default list/round deadline)
ALTER TABLE group_matches
  ADD COLUMN IF NOT EXISTS custom_deadline timestamptz DEFAULT NULL;

-- 3. Allow host to read the match even if they're not a member
-- (The existing RLS lets members read; we need host to read too)
CREATE POLICY IF NOT EXISTS "host_can_read_group"
  ON group_matches FOR SELECT
  USING (host_id = auth.uid());

-- 4. Allow host to read members even if not a member themselves
CREATE POLICY IF NOT EXISTS "host_can_read_group_members"
  ON group_members FOR SELECT
  USING (
    match_id IN (
      SELECT id FROM group_matches WHERE host_id = auth.uid()
    )
  );
