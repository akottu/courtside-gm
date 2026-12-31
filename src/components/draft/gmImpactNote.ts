import { gmImpact, type StarDesignation } from "@/domain/modes/fullGm";
import type { PlayerNote } from "./NoteChip";

/**
 * Full GM's and The Franchise's weight on a seat, as a note: "⭐ ×2" for the Star, "🌟 ×1.5" for a Co-Star, "×0.8"
 * for the rest (the slot's weight). A seat card shows the number in its rating bar's left end; a row as a chip.
 */
export function gmImpactNote(slotIndex: number, stars: StarDesignation): PlayerNote {
  const { multiplier, role } = gmImpact(slotIndex, stars);
  return {
    text: `${role === "star" ? "⭐ " : role === "costar" ? "🌟 " : ""}×${+multiplier.toFixed(2)}`,
    tone: role === "star" ? "star" : role === "costar" ? "costar" : multiplier >= 0.6 ? "plain" : "dim",
  };
}
