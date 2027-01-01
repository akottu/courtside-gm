import type { CSSProperties } from "react";
import { getTier, tierGradient } from "@/domain/players/tiers";

/** The highlight that sweeps across a metal. Transparent outside a narrow band. */
const SHEEN = "linear-gradient(105deg, transparent 42%, rgba(255,255,255,0.85) 50%, transparent 58%)";
const NO_SHEEN = "linear-gradient(transparent, transparent)";

/**
 * A rating number in its tier's metal. `shine` adds the moving highlight; use
 * it where one or a few numbers show at once (a draft card), not in long lists.
 */
export function tierText(rating: number, shine = false): { className: string; style: CSSProperties } {
  const tier = getTier(rating);
  const moving = shine && tier.shine;
  return {
    className: `tier-text${moving ? " tier-shine" : ""}`,
    style: { backgroundImage: `${moving ? SHEEN : NO_SHEEN}, ${tierGradient(tier)}` },
  };
}

/**
 * A card border in its tier's metal, over the card's own background `fill`
 * (a CSS image, such as a gradient). The element keeps its border width class.
 */
export function tierBorder(rating: number, fill: string, shine = false): { className: string; style: CSSProperties } {
  const tier = getTier(rating);
  const moving = shine && tier.shine;
  return {
    className: `tier-border${moving ? " tier-shine" : ""}`,
    style: {
      backgroundImage: `${fill}, ${moving ? SHEEN : NO_SHEEN}, ${tierGradient(tier)}`,
      backgroundOrigin: "padding-box, border-box, border-box",
      backgroundClip: "padding-box, border-box, border-box",
      boxShadow: `0 0 18px -6px ${tier.color}90`,
    },
  };
}

/**
 * The same metal as tierBorder, as a ring on its own layer (a `tier-ring`
 * span inside the card, which must be `relative`): it needs no fill behind
 * it, so the card can be see-through (on a court, CourtFloor's `on-court`).
 */
export function tierRing(rating: number, shine = false): { className: string; style: CSSProperties } {
  const tier = getTier(rating);
  const moving = shine && tier.shine;
  return {
    className: `tier-ring${moving ? " tier-shine" : ""}`,
    style: { backgroundImage: `${moving ? SHEEN : NO_SHEEN}, ${tierGradient(tier)}` },
  };
}

/**
 * A tier's metal three times over, the middle copy reversed, so it flows without a seam: a card's rating bar or plate,
 * whose ends cover the outer copies and leave the middle's sweep showing.
 */
export function mirroredMetal(stops: readonly string[]): string {
  const back = [...stops].reverse();
  return `linear-gradient(110deg, ${[...stops, ...back.slice(1), ...stops.slice(1)].join(", ")})`;
}
