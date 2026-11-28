/**
 * Named tiers for a mode rating, shown next to the number (never instead of
 * it). Everyone starts at 1000 (Silver).
 */
export interface RatingTier {
  name: "Bronze" | "Silver" | "Gold" | "Platinum" | "Diamond";
  /** Lowest rating in the tier. */
  min: number;
  /** Text colour for the tier name (Tailwind class). */
  text: string;
}

// On src/domain/pvp/rating's stretched scale (each tier 300 points, like one CPU level).
export const RATING_TIERS: RatingTier[] = [
  { name: "Diamond", min: 1750, text: "text-cyan-300" },
  { name: "Platinum", min: 1450, text: "text-slate-200" },
  { name: "Gold", min: 1150, text: "text-amber-400" },
  { name: "Silver", min: 850, text: "text-neutral-300" },
  { name: "Bronze", min: -Infinity, text: "text-orange-400" },
];

export function ratingTier(rating: number): RatingTier {
  return RATING_TIERS.find((t) => rating >= t.min) ?? RATING_TIERS[RATING_TIERS.length - 1];
}
