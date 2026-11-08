export interface Tier {
  name: string;
  min: number;
  max: number;
  color: string;
}

// Expanding pyramid: fewest players at the top, most at the bottom.
export const TIERS: Tier[] = [
  { name: "Elite", min: 95, max: 99, color: "#FFD700" },
  { name: "Star", min: 88, max: 94, color: "#C0C0C0" },
  { name: "Starter", min: 78, max: 87, color: "#CD7F32" },
  { name: "Role Player", min: -Infinity, max: 77, color: "#555555" },
];

export function getTier(rating: number): Tier {
  return TIERS.find((t) => rating >= t.min && rating <= t.max) ?? TIERS[TIERS.length - 1];
}
