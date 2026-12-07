/**
 * Each CPU level's play style: a way of drafting that is its own in every
 * mode, so the seven levels feel like seven different GMs and not one GM at
 * seven sharpness settings.
 *
 * A style is a set of bounds on what a level may learn (src/domain/cpu/
 * cpuStrategies): the learners tune each level inside its own bounds and never
 * copy another level's strategy, and whatever is read back is clamped into
 * them. How well a level plays its style is still its place on the ladder
 * (src/domain/cpu/cpu CPU_LADDER). The top three levels also read their
 * opponent as the draft goes (`adapt`, src/domain/cpu/cpuBrain readOpponent).
 */
import type { CpuTier, SealedStyle } from "./cpu";
import type { Strategy } from "./cpuBrain";
import type { GroupStrategy } from "./groupBrain";

type Range = readonly [number, number];

export interface CpuStyle {
  /** The style's name, shown with the level. */
  name: string;
  /** One line on how it drafts. */
  blurb: string;
  /** Head-to-head drafts (cpuBrain Strategy). */
  draft: { star?: Range; pace?: Range; greed?: Range; plan?: boolean };
  /** Group drafts a player at a time (groupBrain GroupStrategy). */
  group: { star?: Range; greed?: Range; cap?: Range };
  /** Sealed group lists (cpu SealedStyle). */
  sealed: { star?: Range; role?: Range; scale?: Range };
  /**
   * How much it adjusts to how its opponent bids in this draft: 0 not at all,
   * 1 fully once it has seen a few bids.
   */
  adapt: number;
}

export const CPU_STYLES: Record<CpuTier, CpuStyle> = {
  rookie: {
    name: "Star-struck",
    blurb: "Overpays for the biggest names",
    draft: { star: [0.8, 1.5], greed: [1, 2.5] },
    group: { star: [0.6, 1.5], greed: [1, 2.5] },
    sealed: { star: [1.5, 3], scale: [1, 2.5] },
    adapt: 0,
  },
  pro: {
    name: "Saver",
    blurb: "Sits on its money and pounces late",
    draft: { pace: [-1.5, -0.7], greed: [0.4, 1] },
    group: { greed: [0.4, 1], cap: [1, 2] },
    sealed: { scale: [0.25, 0.9] },
    adapt: 0,
  },
  starter: {
    name: "Bargain hunter",
    blurb: "Pays fair prices and never chases",
    draft: { star: [-0.4, 0.4], greed: [0.4, 0.9], plan: true },
    group: { star: [-0.4, 0.4], greed: [0.4, 1] },
    sealed: { star: [0.8, 1.4], role: [0.8, 1.4], scale: [0.5, 1] },
    adapt: 0,
  },
  "all-star": {
    name: "Stars and scrubs",
    blurb: "Splurges on the top players, fills the rest for nothing",
    draft: { star: [0.9, 1.5], plan: true },
    group: { star: [0.9, 1.5] },
    sealed: { star: [1.5, 3], role: [0.1, 0.6] },
    adapt: 0,
  },
  superstar: {
    name: "Deep bench",
    blurb: "Spreads its money for a team with no weak spots, and reads how you bid",
    draft: { star: [-1.5, -0.5] },
    group: { star: [-1.5, -0.4] },
    sealed: { star: [0.3, 1.2], role: [1.2, 2.5] },
    adapt: 0.5,
  },
  "hall-of-fame": {
    name: "Price driver",
    blurb: "Bids up early to make you pay, and reads how you bid",
    draft: { greed: [1.15, 2.5], pace: [0, 1.5] },
    group: { greed: [1.15, 2.5] },
    sealed: { scale: [1.1, 2.5] },
    adapt: 0.75,
  },
  legend: {
    name: "Chameleon",
    blurb: "No fixed plan: whatever beats you in this draft",
    draft: {},
    group: {},
    sealed: {},
    adapt: 1,
  },
};

const within = (x: number, range: Range | undefined) => (range ? Math.max(range[0], Math.min(range[1], x)) : x);

/** A head-to-head strategy moved inside `tier`'s style. */
export function draftInStyle(tier: CpuTier, s: Strategy): Strategy {
  const b = CPU_STYLES[tier].draft;
  return {
    ...s,
    star: within(s.star, b.star),
    pace: within(s.pace, b.pace),
    greed: within(s.greed, b.greed),
    plan: b.plan ?? s.plan,
  };
}

/** A group-draft strategy moved inside `tier`'s style. */
export function groupInStyle(tier: CpuTier, s: GroupStrategy): GroupStrategy {
  const b = CPU_STYLES[tier].group;
  return { star: within(s.star, b.star), greed: within(s.greed, b.greed), cap: within(s.cap, b.cap) };
}

type SealedKnobs = Required<Pick<SealedStyle, "star" | "role" | "scale" | "passBelow">>;

/** A sealed-list style moved inside `tier`'s style. */
export function sealedInStyle(tier: CpuTier, s: SealedKnobs): SealedKnobs {
  const b = CPU_STYLES[tier].sealed;
  return { ...s, star: within(s.star, b.star), role: within(s.role, b.role), scale: within(s.scale, b.scale) };
}
