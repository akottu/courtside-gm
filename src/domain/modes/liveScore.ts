/**
 * The power a side would finish with if the draft ended now: the same
 * formula each mode scores a finished roster with, over the players won so
 * far (empty slots are left out, not counted as zero). The draft screen shows
 * it for both sides as players are won.
 */
import { chemistryBoost } from "@/domain/draft/chemistry";
import { rulesOf, type DraftState } from "@/domain/draft/draft";
import { effectiveRating } from "@/domain/draft/positionPenalty";
import { blacktopTeamStrength } from "./blacktop";
import { facilityFor, gmTeamStrength } from "./fullGm";
import { expandPackageRoster } from "./packageDeal";
import { lockerRoomAdjust } from "./lockerRoom";
import type { Roster, Side } from "@/domain/types";

/** Average effective rating of the filled slots plus chemistry; null with nobody yet. */
export function rosterLiveScore(roster: Roster, category: string): number | null {
  return standardLive(roster, category);
}

function standardLive(roster: Roster, category: string): number | null {
  const ratings = roster.flatMap((slot, i) =>
    slot ? [effectiveRating(slot.player.rating, slot.player.positions, i)] : [],
  );
  if (ratings.length === 0) return null;
  return ratings.reduce((a, b) => a + b, 0) / ratings.length + chemistryBoost(roster, category);
}

export function liveTeamScore(state: DraftState, side: Side): number | null {
  const roster = side === "user" ? state.userRoster : state.cpuRoster;
  if (!roster.some(Boolean)) return null;
  switch (rulesOf(state).id) {
    case "blacktop":
      return blacktopTeamStrength(roster, state.category);
    case "full-gm":
      return (
        gmTeamStrength(roster, state.category) + facilityFor(side === "user" ? state.userBudget : state.cpuBudget).bonus
      );
    case "package":
      return standardLive(expandPackageRoster(state, roster).roster, state.category);
    default: {
      const live = standardLive(roster, state.category);
      // Locker Room: the bonuses so far, less the other side's anchor.
      if (live === null || !state.lockerRoom) return live;
      return live + lockerRoomAdjust(state)[side];
    }
  }
}
