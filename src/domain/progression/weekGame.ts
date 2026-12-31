/**
 * One saved game, as the weekly features need it (src/domain/progression/weeklyFeatures WeekGame): the rebuilt
 * draft gives the budget, what the roster cost and the box scores (the same ones the game's page shows), so a
 * player's best game and his share of the points come from the saved row alone.
 */
import type { GameRecord } from "@/domain/gameRecord";
import { rebuildSavedGame } from "@/domain/modes/savedGame";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import type { WeekGame } from "./weeklyFeatures";

/** A saved row with the columns the features read beyond the game itself. */
export type WeekGameRecord = GameRecord & {
  played_at: string;
  start_budget?: number | null;
};

const H2H = new Set(["pvp_async", "pvp_live"]);
/** Full GM's reserves (src/domain/modes/fullGm GM_POSITION_LABELS): not on the floor. */
const BENCH = /^(\d+th Man|Bench)$/;

export function weekGameFromRecord(r: WeekGameRecord): WeekGame {
  const h2h = H2H.has(r.mode ?? "");
  // A head-to-head game's own mode is its match_mode; a CPU game's is its mode ("cpu" is Standard).
  const mode = h2h ? (r.match_mode ?? "standard") : r.mode === "cpu" || !r.mode ? "standard" : r.mode;
  const rebuilt = rebuildSavedGame({ ...r, mode });
  const { draft, series } = rebuilt;
  const spent = (r.user_roster ?? []).reduce((sum, s) => sum + (Number(s.bid_amount) || 0), 0);
  const budget = Number(r.start_budget) || draft.economyBudget || 0;

  let topGame: WeekGame["topGame"] = null;
  let topShare: WeekGame["topShare"] = null;
  if (series.games.length > 0) {
    const boxes = draftBoxScores(draft, series.games);
    const points = new Map<string, number>();
    let teamPoints = 0;
    for (const box of boxes) {
      for (const line of [...box.user.lines, ...box.cpu.lines]) {
        if (!topGame || line.pts > topGame.pts) topGame = { name: line.name, pts: line.pts };
      }
      for (const line of box.user.lines) points.set(line.name, (points.get(line.name) ?? 0) + line.pts);
      teamPoints += box.user.pts;
    }
    if (teamPoints > 0) {
      points.forEach((pts, name) => {
        const share = pts / teamPoints;
        if (!topShare || share > topShare.share) topShare = { name, share };
      });
    }
  }

  let topBid: WeekGame["topBid"] = null;
  for (const h of draft.history) {
    if (h.winner && h.amountPaid > 0 && (!topBid || h.amountPaid > topBid.amount))
      topBid = { name: h.player.name, amount: h.amountPaid };
  }

  return {
    id: r.id,
    userId: r.user_id,
    mode,
    category: String(r.category),
    userWon: Boolean(r.user_won),
    seriesResult: r.series_result,
    playedAt: r.played_at,
    cpuTier: r.cpu_tier ?? null,
    ratingChange: typeof r.rating_change === "number" ? r.rating_change : null,
    h2h,
    opponentName: r.opponent_name ?? "CPU",
    power: Number(rebuilt.userStrength) || 0,
    oppPower: Number(rebuilt.cpuStrength) || 0,
    budget,
    spent,
    // The players on the floor: Full GM's bench is left out, and its "Start PG" is a PG.
    roster: (r.user_roster ?? [])
      .filter((s) => !BENCH.test(s.position_assigned ?? ""))
      .map((s) => ({
        name: s.name,
        team: s.team ?? "",
        season: typeof s.season === "number" ? s.season : null,
        positions: Array.isArray(s.positions) ? s.positions : [],
        assigned: (s.position_assigned ?? "").replace(/^Start /, ""),
      })),
    scores: series.games.map((g) => ({ user: g.userScore, opp: g.cpuScore })),
    topGame,
    topShare,
    topBid,
  };
}
