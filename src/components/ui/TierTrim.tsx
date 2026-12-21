import type { CSSProperties } from "react";
import { trimOf, type Tier, type TierTrim as Trim } from "@/domain/progression/cosmeticTiers";

/** Each metal as a band of light across the edge, and the glow it gives off. */
const METALS: Record<Trim, { image: string; glow: string }> = {
  silver: {
    image: "linear-gradient(135deg,#64748B 0%,#E2E8F0 30%,#F8FAFC 45%,#94A3B8 60%,#CBD5E1 80%,#64748B 100%)",
    glow: "rgba(226,232,240,.35)",
  },
  gold: {
    image: "linear-gradient(135deg,#8A6508 0%,#F5C542 25%,#FFF3C4 45%,#D4A017 60%,#FFE89A 80%,#8A6508 100%)",
    glow: "rgba(245,197,66,.5)",
  },
  diamond: {
    image: "linear-gradient(135deg,#38BDF8 0%,#BDEBFF 25%,#FFFFFF 45%,#7DD3FC 60%,#E0F7FF 80%,#38BDF8 100%)",
    glow: "rgba(125,211,252,.65)",
  },
  prism: {
    image: "linear-gradient(135deg,#FF5C8A 0%,#FFD84D 22%,#4DFFB8 44%,#4DB8FF 66%,#B84DFF 85%,#FF5C8A 100%)",
    glow: "rgba(216,140,255,.7)",
  },
};

/**
 * A court's or banner's trim from tier II (TIER_TRIM): a metal edge round it, silver, gold, diamond, then prism, the
 * same metals as a jersey's sheens. Still, so a tier shows at a glance whatever the effects setting. Put it last in
 * a `relative` box with rounded corners; `width` is the edge's thickness in pixels.
 */
export default function TierTrim({ tier, width = 3 }: { tier: Tier; width?: number }) {
  const trim = trimOf(tier);
  if (!trim) return null;
  const metal = METALS[trim];
  const style: CSSProperties = {
    padding: width,
    backgroundImage: metal.image,
    // Only the edge: the box less its padding.
    WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
    WebkitMaskComposite: "xor",
    maskComposite: "exclude",
    filter: `drop-shadow(0 0 ${width + 1}px ${metal.glow})`,
  };
  return (
    <span
      className="pointer-events-none absolute inset-0 rounded-[inherit]"
      style={style}
      data-trim={trim}
      aria-hidden
    />
  );
}
