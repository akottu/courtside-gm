/**
 * Franchise of the Month's color (Tailwind fuchsia-300, as on its home card):
 * every lot on the board, player or coach, wears it.
 */
export const FRANCHISE_PINK = "#f0abfc";

/** The button on a board card: claim (filled) or, when he wouldn't help, cycle the spot (outlined). */
export const lotButton = (cycle: boolean) =>
  `mt-auto min-h-10 rounded-xl px-3 text-sm font-bold transition disabled:border-transparent disabled:bg-neutral-800 disabled:text-neutral-400 ${
    cycle
      ? "border border-fuchsia-500/60 text-fuchsia-200 hover:bg-fuchsia-500/10"
      : "bg-fuchsia-500 text-neutral-950 hover:bg-fuchsia-400"
  }`;

/** What the cycle button does, for its tooltip. */
export const CYCLE_HINT =
  "He wouldn't make your team better. Buying him takes him off the board, so nobody else gets him, and a new lot takes his spot.";
