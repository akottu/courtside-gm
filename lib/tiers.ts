export interface Tier {
  name: string;
  min: number;
  max: number;
  color: string;
}

// Expanding pyramid: fewest players at the top, most at the bottom.
export const TIERS: Tier[] = [
  { name: "Platinum", min: 95, max: 99, color: "#5B9BD5" },
  { name: "Gold", min: 88, max: 94, color: "#FFD700" },
  { name: "Silver", min: 78, max: 87, color: "#C0C0C0" },
  { name: "Bronze", min: 70, max: 77, color: "#CD7F32" },
  { name: "White", min: -Infinity, max: 69, color: "#FFFFFF" },
];

export function getTier(rating: number): Tier {
  return TIERS.find((t) => rating >= t.min && rating <= t.max) ?? TIERS[TIERS.length - 1];
}
