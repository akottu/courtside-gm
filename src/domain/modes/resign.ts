import { rulesOf, type DraftState } from "@/domain/draft/draft";
import type { RosterEntry } from "@/domain/types";
import { historyOf, serializeModeRoster, type ModeRosterSlot } from "./modeRecord";
import { gameMode } from "./modes";
import { modeEngine } from "./modeEngines";

/**
 * Resigning a game against the CPU during the draft: it's saved as a loss,
 * marked resigned, with whatever each side had drafted. No series is played;
 * the result is a sweep, written winner first like every result (4-0; a
 * Blacktop game, one game to 21, 1-0).
 * The server rates it as a loss and pays it no coins (src/server/rewards.ts).
 */
export interface ResignedGame {
  userRoster: ModeRosterSlot[];
  cpuRoster: ModeRosterSlot[];
  userAvgRating: number;
  cpuAvgRating: number;
  seriesResult: string;
  userWon: false;
  draftHistory: unknown[];
  seriesLog: [];
  resigned: true;
}

/** A side's average rating over the players it has (0 with none yet). */
function averageOf(roster: (RosterEntry | null)[]): number {
  const players = roster.filter((e): e is RosterEntry => e !== null);
  if (players.length === 0) return 0;
  return Math.round((players.reduce((sum, e) => sum + e.player.rating, 0) / players.length) * 100) / 100;
}

/** The saved record of a draft resigned against the CPU, in mode `mode` ("cpu" for Standard). */
export function resignedGame(draft: DraftState, mode: string): ResignedGame {
  const labels = [...rulesOf(draft).slotLabels];
  return {
    userRoster: serializeModeRoster(draft.userRoster, labels),
    cpuRoster: serializeModeRoster(draft.cpuRoster, labels),
    userAvgRating: averageOf(draft.userRoster),
    cpuAvgRating: averageOf(draft.cpuRoster),
    seriesResult: modeEngine(gameMode(mode).id).singleGame ? "1-0" : "4-0",
    userWon: false,
    draftHistory: historyOf(draft.history),
    seriesLog: [],
    resigned: true,
  };
}
