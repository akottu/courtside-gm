/**
 * The color band a player's rating falls in. NBA players are rated 65 and up;
 * anything below 65 is a celebrity, rapper or movie character, shown off the
 * metal ladder so they never look like a weak NBA player.
 */
export interface Tier {
  name: string;
  min: number;
  max: number;
  /** One solid color: glows, accent bars, the share image. */
  color: string;
  /** Gradient stops, dark edge to bright highlight and back, so it reads as metal. */
  stops: string[];
  /** Metals get a moving highlight on the draft card; Celebrity doesn't. */
  shine: boolean;
}

// Fewest players at the top, most in the middle. Each band is its own hue
// family (copper, gray, gold, teal, violet, pink) so no two look alike.
export const TIERS: Tier[] = [
  {
    name: "Diamond",
    min: 95,
    max: 100,
    color: "#A5B4FC",
    stops: ["#818CF8", "#C7D2FE", "#FFFFFF", "#A5F3FC", "#C4B5FD", "#818CF8"],
    shine: true,
  },
  {
    name: "Platinum",
    min: 90,
    max: 94,
    color: "#5EEAD4",
    stops: ["#14B8A6", "#5EEAD4", "#E6FFFA", "#99F6E4", "#2DD4BF", "#14B8A6"],
    shine: true,
  },
  {
    name: "Gold",
    min: 85,
    max: 89,
    color: "#E2B13C",
    stops: ["#A87B13", "#E2B13C", "#FFF1C1", "#F2CF6B", "#B8861B", "#A87B13"],
    shine: true,
  },
  {
    name: "Silver",
    min: 75,
    max: 84,
    color: "#C4C9D1",
    stops: ["#8A929E", "#C4C9D1", "#FAFAFA", "#D9DDE3", "#9AA1AC", "#8A929E"],
    shine: true,
  },
  {
    name: "Bronze",
    min: 65,
    max: 74,
    color: "#C9773F",
    stops: ["#8E4B22", "#C9773F", "#F6C39A", "#DA915C", "#9C5628", "#8E4B22"],
    shine: true,
  },
  {
    name: "Celebrity",
    min: -Infinity,
    max: 64,
    color: "#F472B6",
    stops: ["#EC4899", "#F472B6", "#FBCFE8", "#F9A8D4", "#EC4899"],
    shine: false,
  },
];

export function getTier(rating: number): Tier {
  return TIERS.find((t) => rating >= t.min && rating <= t.max) ?? TIERS[TIERS.length - 1];
}

/** The tier's metal as a CSS gradient, for a fill clipped to text or a border. */
export const tierGradient = (tier: Tier) => `linear-gradient(110deg, ${tier.stops.join(", ")})`;
