-- RPC function for mode-specific leaderboards (used by FeaturedModeCard)
-- Run this in your Supabase SQL editor.

CREATE OR REPLACE FUNCTION get_mode_leaderboard(p_mode text, p_limit int DEFAULT 5)
RETURNS TABLE(
  user_id uuid,
  display_name text,
  avatar_url text,
  wins bigint,
  losses bigint,
  net_wins bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT
    g.user_id,
    p.display_name,
    p.avatar_url,
    COUNT(*) FILTER (WHERE g.user_won) AS wins,
    COUNT(*) FILTER (WHERE NOT g.user_won) AS losses,
    COUNT(*) FILTER (WHERE g.user_won) - COUNT(*) FILTER (WHERE NOT g.user_won) AS net_wins
  FROM games g
  JOIN profiles p ON p.id = g.user_id
  WHERE g.mode = p_mode
  GROUP BY g.user_id, p.display_name, p.avatar_url
  ORDER BY net_wins DESC, wins DESC
  LIMIT p_limit;
$$;
