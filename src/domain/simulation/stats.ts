import { CATEGORIES } from "@/domain/players/categories";
import { THEMES } from "@/domain/progression/dailyThemes";
import { poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import type { GameRecord } from "@/domain/gameRecord";
import type { CategoryId } from "@/domain/types";

export interface CategoryRecord {
  /** Highest average team rating drafted in this game type. */
  bestRating: number;
  category: CategoryId | string;
  name: string;
  games: number;
  wins: number;
  losses: number;
  winPct: number;
}

export interface BestTeam {
  gameId: string;
  avgRating: number;
  category: CategoryId | string;
  categoryName: string;
  playedAt: string;
  userWon: boolean;
}

export interface Streak {
  type: "win" | "loss";
  count: number;
}

export interface ProfileStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  winPct: number;
  avgTeamRating: number;
  byCategory: CategoryRecord[];
  bestTeam: BestTeam | null;
  streak: Streak;
}

export function categoryName(id: CategoryId | string): string {
  const cat = CATEGORIES.find((c) => c.id === id);
  if (cat) return cat.name;
  // Check daily themes for friendly names
  const theme = THEMES.find((t) => t.id === id);
  if (theme) return theme.name;
  // Check pool display names (handles ROTYs, DPOYs, etc.)
  const poolInfo = poolDisplayInfo(id);
  if (poolInfo.name !== id) return poolInfo.name;
  // Fallback: convert kebab-case to Title Case
  return id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function pct(wins: number, games: number): number {
  return games === 0 ? 0 : Math.round((wins / games) * 1000) / 10;
}

/**
 * Everything the profile page shows, derived from the user's game rows.
 * `games` must be ordered newest-first — the streak reads from the front.
 */
/** A game against another GM (everything else, in any mode, was against the CPU). */
export const isHeadToHead = (g: { mode?: string | null }) => g.mode === "pvp_async" || g.mode === "pvp_live";

export function computeProfileStats(games: GameRecord[]): ProfileStats {
  const gamesPlayed = games.length;
  const wins = games.filter((g) => g.user_won).length;

  const byCategoryMap = new Map<string, CategoryRecord>();
  for (const game of games) {
    const existing = byCategoryMap.get(game.category) ?? {
      category: game.category,
      name: categoryName(game.category),
      games: 0,
      wins: 0,
      losses: 0,
      winPct: 0,
      bestRating: 0,
    };
    existing.games += 1;
    existing.bestRating = Math.max(existing.bestRating, Number(game.user_avg_rating));
    if (game.user_won) existing.wins += 1;
    else existing.losses += 1;
    byCategoryMap.set(game.category, existing);
  }
  const byCategory = Array.from(byCategoryMap.values())
    .map((rec) => ({ ...rec, winPct: pct(rec.wins, rec.games) }))
    // Most-played first, then by name so the order is stable between renders.
    .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));

  let bestTeam: BestTeam | null = null;
  let ratingTotal = 0;
  for (const game of games) {
    const avg = Number(game.user_avg_rating);
    ratingTotal += avg;
    if (!bestTeam || avg > bestTeam.avgRating) {
      bestTeam = {
        gameId: game.id,
        avgRating: avg,
        category: game.category,
        categoryName: categoryName(game.category),
        playedAt: game.played_at,
        userWon: game.user_won,
      };
    }
  }

  // Counts how far back the most recent game's outcome runs unbroken. Zero
  // games played reads as a 0-game win streak rather than a special case.
  let streakCount = 0;
  const streakType: "win" | "loss" = games[0]?.user_won === false ? "loss" : "win";
  for (const game of games) {
    if (game.user_won === (streakType === "win")) streakCount += 1;
    else break;
  }

  return {
    gamesPlayed,
    wins,
    losses: gamesPlayed - wins,
    winPct: pct(wins, gamesPlayed),
    avgTeamRating: gamesPlayed === 0 ? 0 : Math.round((ratingTotal / gamesPlayed) * 10) / 10,
    byCategory,
    bestTeam,
    streak: { type: streakType, count: streakCount },
  };
}
