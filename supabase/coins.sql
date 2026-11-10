-- Currency system: add coins to profiles
-- Run this in the Supabase SQL editor

-- Add coins column (default 200 for new users, existing users get 200 too)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS coins integer NOT NULL DEFAULT 200;

-- Track which pools each user has purchased
-- (starter pools are free and don't need to be tracked)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS purchased_pools text[] NOT NULL DEFAULT '{}';

-- Track which pools are condition-unlocked (roster-based unlocks, stored after each game)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS unlocked_pools text[] NOT NULL DEFAULT '{}';

-- Track which cosmetics each user has purchased
-- (achievement unlocks availability, coins purchase the item)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS purchased_cosmetics text[] NOT NULL DEFAULT '{}';

-- Add newly unlocked pools (from roster-based conditions) to a user's unlocked list
CREATE OR REPLACE FUNCTION unlock_pools(pool_ids text[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE profiles
  SET unlocked_pools = (
    SELECT array_agg(DISTINCT elem)
    FROM unnest(unlocked_pools || pool_ids) AS elem
  )
  WHERE id = auth.uid();
END;
$$;

-- Server-side coin award (takes uid, for API routes using service role)
CREATE OR REPLACE FUNCTION award_coins_server(uid uuid, amount integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE profiles
  SET coins = coins + amount
  WHERE id = uid;
END;
$$;

-- Atomically award coins to a user (client-side, uses auth.uid())
CREATE OR REPLACE FUNCTION award_coins(amount integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE profiles
  SET coins = coins + amount
  WHERE id = auth.uid();
END;
$$;

-- Purchase a cosmetic: deducts coins and adds cosmetic to purchased list
CREATE OR REPLACE FUNCTION purchase_cosmetic(cosmetic_id text, cost integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_coins integer;
  current_cosmetics text[];
BEGIN
  SELECT coins, purchased_cosmetics INTO current_coins, current_cosmetics
  FROM profiles
  WHERE id = auth.uid()
  FOR UPDATE;

  IF cosmetic_id = ANY(current_cosmetics) THEN
    RETURN true;
  END IF;

  IF current_coins < cost THEN
    RETURN false;
  END IF;

  UPDATE profiles
  SET coins = coins - cost,
      purchased_cosmetics = array_append(purchased_cosmetics, cosmetic_id)
  WHERE id = auth.uid();

  RETURN true;
END;
$$;

-- Purchase a pool: deducts coins and adds pool to purchased list
-- Returns true if successful, false if not enough coins or already purchased
CREATE OR REPLACE FUNCTION purchase_pool(pool_id text, cost integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_coins integer;
  current_pools text[];
BEGIN
  -- Get current state
  SELECT coins, purchased_pools INTO current_coins, current_pools
  FROM profiles
  WHERE id = auth.uid()
  FOR UPDATE;

  -- Already purchased?
  IF pool_id = ANY(current_pools) THEN
    RETURN true;
  END IF;

  -- Not enough coins?
  IF current_coins < cost THEN
    RETURN false;
  END IF;

  -- Deduct and add pool
  UPDATE profiles
  SET coins = coins - cost,
      purchased_pools = array_append(purchased_pools, pool_id)
  WHERE id = auth.uid();

  RETURN true;
END;
$$;
