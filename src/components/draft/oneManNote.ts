import { ONE_MAN_REST_WEIGHT, ONE_MAN_STAR_WEIGHT, starOf } from "@/domain/modes/oneManShow";
import type { Roster } from "@/domain/types";
import type { PlayerNote } from "./NoteChip";

/** One-Man Show: what a slot's player counts for in the team score (the star ⭐ ×2, the rest ×0.5). */
export function oneManNote(roster: Roster, slotIndex: number): PlayerNote | undefined {
  const entry = roster[slotIndex];
  if (!entry) return undefined;
  return starOf(roster) === entry
    ? { text: `⭐ ×${ONE_MAN_STAR_WEIGHT}`, tone: "star" }
    : { text: `×${ONE_MAN_REST_WEIGHT}`, tone: "dim" };
}
