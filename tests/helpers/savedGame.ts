/**
 * Builders for saved-game tests: a finished draft to save, and game rows in
 * the shapes public.games holds (src/domain/gameRecord.ts,
 * src/domain/modes/modeRecord.ts).
 */
import playersData from "@/content/players.json";
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  placeUserPick,
  submitUserAction,
  type DraftState,
} from "@/domain/draft/draft";
import type { GameRecord, SavedRosterSlot } from "@/domain/gameRecord";
import type { Player } from "@/domain/types";

export const PLAYERS = playersData as Player[];
export const LIVE = new Map(PLAYERS.map((p) => [p.id, p]));

/**
 * Plays a CPU draft to the end with a fixed scripted user (the approach of
 * tests/helpers/cpuGameGolden.ts). Call inside withSeed. Throws if it doesn't finish.
 */
export function playOut(start: DraftState): DraftState {
  let s = start;
  for (let guard = 0; guard < 1000 && s.phase !== "done"; guard++) {
    if (s.phase === "bidding") {
      const p = s.currentPlayer!;
      const r = (p.rating * 7 + s.history.length) % 10;
      if (s.userBudget > 0 && r < 2) s = submitUserAction(s, { passed: true });
      else {
        const share = Math.max(1, Math.round((s.economyBudget ?? 25) / 8));
        s = submitUserAction(s, { passed: false, amount: Math.min(s.userBudget, share + (r % 3) - 1) });
      }
    } else if (s.phase === "revealing") s = advanceAfterReveal(s);
    else if (s.phase === "placing") s = placeUserPick(s, s.placementOptions![0]);
    else if (s.phase === "auto-awarding") s = awardNextFreePlayer(s);
  }
  if (s.phase !== "done") throw new Error("the scripted draft didn't finish");
  return s;
}

/** A saved row: the columns given, plus the ones every row has. */
export function asRecord(row: Record<string, unknown>, mode: string): GameRecord {
  return {
    id: "g1",
    played_at: "2026-11-01T00:00:00Z",
    user_id: "u1",
    recap_text: null,
    recap_source: null,
    mode,
    ...row,
  } as GameRecord;
}

/** The row data/modeSave.ts writes, given the params a mode page passes it. */
export function modeRow(p: {
  mode: string;
  category: string;
  userRoster: SavedRosterSlot[];
  cpuRoster: SavedRosterSlot[];
  userAvgRating: number;
  cpuAvgRating: number;
  seriesResult: string;
  userWon: boolean;
  draftHistory: unknown[];
  seriesLog: unknown[];
}): GameRecord {
  return asRecord(
    {
      category: p.category,
      user_roster: p.userRoster,
      cpu_roster: p.cpuRoster,
      user_avg_rating: Number(p.userAvgRating.toFixed(2)),
      cpu_avg_rating: Number(p.cpuAvgRating.toFixed(2)),
      series_result: p.seriesResult,
      user_won: p.userWon,
      draft_history: p.draftHistory,
      series_log: p.seriesLog,
    },
    p.mode,
  );
}

/** JSON round trip, as the row goes through Postgres jsonb and back. */
export const viaDb = (g: GameRecord): GameRecord => JSON.parse(JSON.stringify(g));

/** One saved roster slot (a 70-rated player bought for $2 unless overridden). */
export const savedSlot = (id: number, pos: string, extra: Partial<SavedRosterSlot> = {}): SavedRosterSlot => ({
  player_id: id,
  name: `P${id}`,
  rating: 70,
  position_assigned: pos,
  bid_amount: 2,
  effective_rating: 70,
  team: null,
  number: null,
  ...extra,
});

/** Ten real player ids: the first five on the user's team, the rest the CPU's. */
export const ROW_IDS = PLAYERS.slice(0, 10).map((p) => p.id);

/** A standard saved row (a 4-2 win, no history or series log), with any columns overridden. */
export const baseRow = (over: Record<string, unknown> = {}): GameRecord =>
  asRecord(
    {
      category: "hall-of-fame",
      user_roster: ROW_IDS.slice(0, 5).map((id, i) => savedSlot(id, ["PG", "SG", "SF", "PF", "C"][i])),
      cpu_roster: ROW_IDS.slice(5).map((id, i) => savedSlot(id, ["PG", "SG", "SF", "PF", "C"][i])),
      user_avg_rating: 70,
      cpu_avg_rating: 68,
      series_result: "4-2",
      user_won: true,
      draft_history: [],
      series_log: [],
      ...over,
    },
    "cpu",
  );
