-- Allow guests in group_members by changing user_id from uuid to text.
-- Guests have IDs like "guest-<uuid>" which aren't valid UUIDs and
-- don't reference profiles.

-- Drop the foreign key constraint on user_id
ALTER TABLE public.group_members DROP CONSTRAINT IF EXISTS group_members_user_id_fkey;

-- Change the column type from uuid to text
ALTER TABLE public.group_members ALTER COLUMN user_id TYPE text USING user_id::text;

-- Also fix group_lists and group_round_bids if they reference profiles
ALTER TABLE public.group_lists DROP CONSTRAINT IF EXISTS group_lists_user_id_fkey;
ALTER TABLE public.group_lists ALTER COLUMN user_id TYPE text USING user_id::text;

-- group_round_bids
DO $$ BEGIN
  ALTER TABLE public.group_round_bids DROP CONSTRAINT IF EXISTS group_round_bids_user_id_fkey;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE public.group_round_bids ALTER COLUMN user_id TYPE text USING user_id::text;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- group_secrets
DO $$ BEGIN
  ALTER TABLE public.group_secrets DROP CONSTRAINT IF EXISTS group_secrets_user_id_fkey;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE public.group_secrets ALTER COLUMN user_id TYPE text USING user_id::text;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;
