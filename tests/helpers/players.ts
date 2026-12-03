// Starting-state finders for the player tests (tests/unit/players/): content picked by rule from the
// pool data, so a test keeps working when the players or their teams change.
import { poolEntries, poolIds } from "@/domain/players/poolData";
import { TEAM_COLORS } from "@/domain/players/teamColors";

/** A team some pool card lists that has no colors of its own (an old ABA team, a college), first in pool order. */
export function uncoloredTeam(): string {
  for (const id of poolIds())
    for (const e of poolEntries(id))
      for (const team of e.teams) if (!team.includes("/") && !(team.trim() in TEAM_COLORS)) return team;
  throw new Error("every team in the pool data has colors: no uncolored team to test with");
}

/** The pools of movie casts (real players and characters together): no public page, their casts aren't ours to list. */
export const MOVIE_POOLS = ["space-jam", "space-jam-2", "uncle-drew", "like-mike", "hustle", "blue-chips"];
