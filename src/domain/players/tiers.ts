/**
 * The color band a player's rating falls in. Seven metals for NBA seasons (Iron
 * for the 50s and early 60s: bench seasons, cameos), and below 50, where the
 * celebrities, rappers and movie characters sit, four plain matte colors:
 * no shine and no bright highlight, so they never look like a prize.
 */
export interface Tier {
  name: string;
  min: number;
  max: number;
  /** One solid color: glows, accent bars, the share image. */
  color: string;
  /** Gradient stops: dark edge to bright highlight and back for a metal; a gentle two-tone for a matte color. */
  stops: string[];
  /** A moving highlight on the draft card: the metals only. */
  shine: boolean;
}

// Fewest players at the top, most in the middle. Each band is its own hue
// family (deep galaxy, prismatic violet, teal, gold, silver, copper, gunmetal; then matte
// blue, green, red, pink) so no two look alike.
export const TIERS: Tier[] = [
  {
    // Only five players ever reach it (best seasons of Jordan, Kareem, Duncan,
    // LeBron and Jokic), so it's saturated and dark where Diamond is pale.
    name: "Galaxy",
    min: 99,
    max: 100,
    color: "#C026D3",
    stops: ["#2E1065", "#7C3AED", "#EC4899", "#FDE68A", "#22D3EE", "#6366F1", "#2E1065"],
    shine: true,
  },
  {
    name: "Diamond",
    min: 95,
    max: 98,
    color: "#D8B4FE",
    stops: ["#A78BFA", "#F0ABFC", "#FFFFFF", "#67E8F9", "#C4B5FD", "#A78BFA"],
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
    name: "Iron",
    min: 50,
    max: 64,
    color: "#8A96A3",
    stops: ["#3A424B", "#5E6975", "#B4BEC9", "#6F7A86", "#444D57", "#3A424B"],
    shine: true,
  },
  {
    name: "Sapphire",
    min: 45,
    max: 49,
    color: "#7C9CC9",
    stops: ["#5F7FAD", "#7C9CC9", "#6B8BB9"],
    shine: false,
  },
  {
    name: "Jade",
    min: 40,
    max: 44,
    color: "#76B392",
    stops: ["#5A9677", "#76B392", "#669F82"],
    shine: false,
  },
  {
    name: "Ruby",
    min: 35,
    max: 39,
    color: "#CC8080",
    stops: ["#AD6262", "#CC8080", "#BB7070"],
    shine: false,
  },
  {
    name: "Quartz",
    min: -Infinity,
    max: 34,
    color: "#C890B0",
    stops: ["#A97194", "#C890B0", "#B880A0"],
    shine: false,
  },
];

export function getTier(rating: number): Tier {
  return TIERS.find((t) => rating >= t.min && rating <= t.max) ?? TIERS[TIERS.length - 1];
}

/** The tier's metal as a CSS gradient, for a fill clipped to text or a border. */
export const tierGradient = (tier: Tier) => `linear-gradient(110deg, ${tier.stops.join(", ")})`;
