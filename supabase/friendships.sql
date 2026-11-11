-- Friendships system
-- A friendship is a two-way relationship between two users.
-- One user sends a request (requester), the other accepts (addressee).
-- Status: pending → accepted | declined

CREATE TABLE IF NOT EXISTS friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON friendships(requester_id);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON friendships(addressee_id);
CREATE INDEX IF NOT EXISTS idx_friendships_status ON friendships(status);

-- RLS: users can see their own friendships
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_see_own_friendships"
  ON friendships FOR SELECT
  USING (requester_id = auth.uid() OR addressee_id = auth.uid());

CREATE POLICY "users_can_send_requests"
  ON friendships FOR INSERT
  WITH CHECK (requester_id = auth.uid() AND status = 'pending');

CREATE POLICY "addressee_can_update"
  ON friendships FOR UPDATE
  USING (addressee_id = auth.uid() OR requester_id = auth.uid());

CREATE POLICY "either_party_can_delete"
  ON friendships FOR DELETE
  USING (requester_id = auth.uid() OR addressee_id = auth.uid());

-- RPC: send a friend request (idempotent — returns existing if already sent)
CREATE OR REPLACE FUNCTION send_friend_request(target_id uuid)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  me uuid := auth.uid();
  existing friendships%ROWTYPE;
  result friendships%ROWTYPE;
BEGIN
  IF me IS NULL THEN RETURN json_build_object('error', 'Not signed in'); END IF;
  IF me = target_id THEN RETURN json_build_object('error', 'Cannot friend yourself'); END IF;

  -- Check if any friendship exists between these two (in either direction)
  SELECT * INTO existing FROM friendships
    WHERE (requester_id = me AND addressee_id = target_id)
       OR (requester_id = target_id AND addressee_id = me)
    LIMIT 1;

  IF existing.id IS NOT NULL THEN
    -- If they already sent US a request, auto-accept it
    IF existing.requester_id = target_id AND existing.status = 'pending' THEN
      UPDATE friendships SET status = 'accepted', updated_at = now()
        WHERE id = existing.id
        RETURNING * INTO result;
      RETURN json_build_object('status', 'accepted', 'id', result.id);
    END IF;
    -- If declined, allow re-request by updating
    IF existing.status = 'declined' THEN
      UPDATE friendships SET status = 'pending', requester_id = me, addressee_id = target_id, updated_at = now()
        WHERE id = existing.id
        RETURNING * INTO result;
      RETURN json_build_object('status', 'pending', 'id', result.id);
    END IF;
    RETURN json_build_object('status', existing.status, 'id', existing.id);
  END IF;

  -- Create new request
  INSERT INTO friendships (requester_id, addressee_id, status)
    VALUES (me, target_id, 'pending')
    RETURNING * INTO result;
  RETURN json_build_object('status', 'pending', 'id', result.id);
END;
$$;

-- RPC: accept a friend request
CREATE OR REPLACE FUNCTION accept_friend_request(friendship_id uuid)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  me uuid := auth.uid();
  f friendships%ROWTYPE;
BEGIN
  SELECT * INTO f FROM friendships WHERE id = friendship_id;
  IF f.id IS NULL THEN RETURN json_build_object('error', 'Not found'); END IF;
  IF f.addressee_id <> me THEN RETURN json_build_object('error', 'Not your request'); END IF;
  IF f.status <> 'pending' THEN RETURN json_build_object('error', 'Already handled'); END IF;

  UPDATE friendships SET status = 'accepted', updated_at = now() WHERE id = friendship_id;
  RETURN json_build_object('status', 'accepted');
END;
$$;

-- RPC: decline a friend request
CREATE OR REPLACE FUNCTION decline_friend_request(friendship_id uuid)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  me uuid := auth.uid();
  f friendships%ROWTYPE;
BEGIN
  SELECT * INTO f FROM friendships WHERE id = friendship_id;
  IF f.id IS NULL THEN RETURN json_build_object('error', 'Not found'); END IF;
  IF f.addressee_id <> me THEN RETURN json_build_object('error', 'Not your request'); END IF;

  UPDATE friendships SET status = 'declined', updated_at = now() WHERE id = friendship_id;
  RETURN json_build_object('status', 'declined');
END;
$$;

-- RPC: remove a friend (either party can do it)
CREATE OR REPLACE FUNCTION remove_friend(friendship_id uuid)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  me uuid := auth.uid();
  f friendships%ROWTYPE;
BEGIN
  SELECT * INTO f FROM friendships WHERE id = friendship_id;
  IF f.id IS NULL THEN RETURN json_build_object('error', 'Not found'); END IF;
  IF f.requester_id <> me AND f.addressee_id <> me THEN
    RETURN json_build_object('error', 'Not your friendship');
  END IF;

  DELETE FROM friendships WHERE id = friendship_id;
  RETURN json_build_object('status', 'removed');
END;
$$;

-- RPC: get friends list with profile info
CREATE OR REPLACE FUNCTION get_friends(for_user uuid DEFAULT NULL)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  uid uuid := COALESCE(for_user, auth.uid());
  result json;
BEGIN
  SELECT json_agg(row_to_json(t)) INTO result FROM (
    SELECT
      f.id as friendship_id,
      f.status,
      f.requester_id,
      f.addressee_id,
      f.created_at,
      CASE WHEN f.requester_id = uid THEN f.addressee_id ELSE f.requester_id END as friend_id,
      p.display_name,
      p.avatar_url,
      p.gm_title
    FROM friendships f
    JOIN profiles p ON p.id = CASE WHEN f.requester_id = uid THEN f.addressee_id ELSE f.requester_id END
    WHERE (f.requester_id = uid OR f.addressee_id = uid)
    ORDER BY f.status ASC, f.updated_at DESC
  ) t;
  RETURN COALESCE(result, '[]'::json);
END;
$$;
