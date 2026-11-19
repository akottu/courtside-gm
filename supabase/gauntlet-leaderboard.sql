-- Gauntlet standings: each GM's longest run (rounds won before elimination).
-- A Gauntlet game row is saved once per run, at elimination, with one
-- series_log entry per round played. Run this in the Supabase SQL editor.

CREATE OR REPLACE FUNCTION get_gauntlet_leaderboard(p_limit int DEFAULT 5)
RETURNS TABLE(
  user_id uuid,
  display_name text,
  avatar_url text,
  best_streak bigint,
  runs bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  WITH run_streaks AS (
    SELECT
      g.user_id,
      g.played_at,
      (
        SELECT COUNT(*)
        FROM jsonb_array_elements(g.series_log) AS r
        WHERE r->>'winner' = 'user'
      ) AS streak
    FROM games g
    WHERE g.mode = 'gauntlet'
  )
  SELECT
    s.user_id,
    p.display_name,
    p.avatar_url,
    MAX(s.streak) AS best_streak,
    COUNT(*) AS runs
  FROM run_streaks s
  JOIN profiles p ON p.id = s.user_id
  GROUP BY s.user_id, p.display_name, p.avatar_url
  HAVING MAX(s.streak) > 0
  -- Ties: fewer runs needed to reach that streak ranks higher.
  ORDER BY best_streak DESC, runs ASC
  LIMIT p_limit;
$$;
