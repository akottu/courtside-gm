-- Add unique username column to profiles for shareable URLs (/u/username)

-- 1. Add the column (nullable at first so existing rows don't break)
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS username text UNIQUE;

-- 2. Create index for fast lookups
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);

-- 3. Backfill existing users: generate username from display_name
-- "Jacob C." → "jacobc", "akottu" → "akottu", duplicates get a suffix
DO $$
DECLARE
  r RECORD;
  base text;
  candidate text;
  suffix int;
BEGIN
  FOR r IN SELECT id, display_name FROM profiles WHERE username IS NULL AND display_name IS NOT NULL
  LOOP
    -- Lowercase, remove dots/spaces/special chars
    base := lower(regexp_replace(r.display_name, '[^a-zA-Z0-9]', '', 'g'));
    IF base = '' THEN base := 'gm'; END IF;

    candidate := base;
    suffix := 1;

    -- Keep trying until we find a unique one
    LOOP
      BEGIN
        UPDATE profiles SET username = candidate WHERE id = r.id;
        EXIT; -- success
      EXCEPTION WHEN unique_violation THEN
        suffix := suffix + 1;
        candidate := base || suffix::text;
      END;
    END LOOP;
  END LOOP;
END $$;

-- 4. Trigger: auto-update username when display_name changes
CREATE OR REPLACE FUNCTION sync_username_from_display_name()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  base text;
  candidate text;
  suffix int;
BEGIN
  IF NEW.display_name IS NOT NULL AND (OLD.display_name IS DISTINCT FROM NEW.display_name) THEN
    base := lower(regexp_replace(NEW.display_name, '[^a-zA-Z0-9]', '', 'g'));
    IF base = '' THEN base := 'gm'; END IF;
    IF length(base) < 3 THEN base := base || 'gm'; END IF;
    candidate := base;
    suffix := 1;
    LOOP
      BEGIN
        NEW.username := candidate;
        RETURN NEW;
      EXCEPTION WHEN unique_violation THEN
        suffix := suffix + 1;
        candidate := base || suffix::text;
      END;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_username ON profiles;
CREATE TRIGGER trg_sync_username
  BEFORE UPDATE OF display_name ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION sync_username_from_display_name();

-- 5. RPC to change username (validates format, checks uniqueness)
CREATE OR REPLACE FUNCTION change_username(new_username text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  me uuid := auth.uid();
  cleaned text;
BEGIN
  IF me IS NULL THEN RETURN json_build_object('error', 'Not signed in'); END IF;

  -- Clean and validate
  cleaned := lower(trim(new_username));

  IF length(cleaned) < 3 THEN
    RETURN json_build_object('error', 'Username must be at least 3 characters');
  END IF;
  IF length(cleaned) > 20 THEN
    RETURN json_build_object('error', 'Username must be 20 characters or less');
  END IF;
  IF cleaned !~ '^[a-z0-9][a-z0-9_-]*[a-z0-9]$' AND length(cleaned) > 2 THEN
    RETURN json_build_object('error', 'Username can only contain letters, numbers, hyphens and underscores');
  END IF;
  IF cleaned ~ '^[0-9-]' THEN
    RETURN json_build_object('error', 'Username must start with a letter');
  END IF;

  -- Try to update
  BEGIN
    UPDATE profiles SET username = cleaned WHERE id = me;
    RETURN json_build_object('ok', true, 'username', cleaned);
  EXCEPTION WHEN unique_violation THEN
    RETURN json_build_object('error', 'That username is already taken');
  END;
END;
$$;

-- 5. RPC to look up a user by username
CREATE OR REPLACE FUNCTION get_profile_by_username(uname text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  result json;
BEGIN
  SELECT json_build_object(
    'id', p.id,
    'display_name', p.display_name,
    'avatar_url', p.avatar_url,
    'username', p.username,
    'gm_title', p.gm_title,
    'gm_title_reason', p.gm_title_reason
  ) INTO result
  FROM profiles p
  WHERE p.username = lower(trim(uname));

  RETURN result;
END;
$$;
