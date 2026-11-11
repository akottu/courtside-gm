-- Add timestamp tracking when GM nickname was last regenerated.
-- Used to implement session-based regen: only regenerate if 30+ min since last update.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS gm_title_updated_at timestamptz;

-- Backfill: set existing titled users to now so they don't all regen immediately
UPDATE profiles SET gm_title_updated_at = now() WHERE gm_title IS NOT NULL AND gm_title_updated_at IS NULL;
