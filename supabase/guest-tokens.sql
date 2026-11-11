-- Guest tokens for group game guests (no account required).
-- Guests are identified by a "guest-<uuid>" string in group_members.user_id.
-- The token authenticates subsequent requests (bids, placements).
CREATE TABLE IF NOT EXISTS guest_tokens (
  guest_id text PRIMARY KEY,
  token uuid NOT NULL,
  match_id uuid NOT NULL REFERENCES group_matches(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Guest',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Index for looking up by match
CREATE INDEX IF NOT EXISTS idx_guest_tokens_match ON guest_tokens(match_id);
