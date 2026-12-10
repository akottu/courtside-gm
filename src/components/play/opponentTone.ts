import type { Opponent } from "@/domain/modes/catalog";

/**
 * Each opponent's color on New game: its button when picked, the ratings
 * shown with it, and the start button at the bottom. Kept apart from the mode kinds' colors (src/domain/modes/modes
 * KIND_COLORS: amber, rose, lime, violet), so an opponent never reads as a kind.
 */
export const OPPONENT_TONE: Record<Opponent, { picked: string; text: string; button: string }> = {
  solo: {
    picked: "border-sky-400 bg-sky-400/10",
    text: "text-sky-300",
    button: "bg-sky-400 text-sky-950 hover:bg-sky-300",
  },
  cpu: {
    picked: "border-indigo-300 bg-indigo-300/10",
    text: "text-indigo-200",
    button: "bg-indigo-300 text-indigo-950 hover:bg-indigo-200",
  },
  friend: {
    picked: "border-fuchsia-400 bg-fuchsia-400/10",
    text: "text-fuchsia-300",
    button: "bg-fuchsia-400 text-fuchsia-950 hover:bg-fuchsia-300",
  },
  online: {
    picked: "border-teal-400 bg-teal-400/10",
    text: "text-teal-300",
    button: "bg-teal-400 text-teal-950 hover:bg-teal-300",
  },
};
