export interface Tier {
  name: string;
  min: number;
  max: number;
  color: string;
}

// Expanding pyramid: fewest players at the top, most at the bottom.
export const TIERS: Tier[] = [
  { name: "Diamond", min: 98, max: 99, color: "#B9F2FF" },
  { name: "Gold", min: 95, max: 97, color: "#FFD700" },
  { name: "Silver", min: 91, max: 94, color: "#C0C0C0" },
  { name: "Bronze", min: 86, max: 90, color: "#CD7F32" },
  { name: "Amethyst", min: 80, max: 85, color: "#9966CC" },
  { name: "Ruby", min: 72, max: 79, color: "#E0115F" },
  { name: "Sapphire", min: 62, max: 71, color: "#0F52BA" },
  { name: "Emerald", min: -Infinity, max: 61, color: "#50C878" },
];

export function getTier(rating: number): Tier {
  return TIERS.find((t) => rating >= t.min && rating <= t.max) ?? TIERS[TIERS.length - 1];
}
