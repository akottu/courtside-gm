import { PRISM_BAND } from "@/domain/progression/cosmeticTiers";

/**
 * A prism's rainbow band sweeping across the nearest positioned parent: tier V
 * of a court or banner (src/domain/progression/cosmeticTiers).
 */
export default function PrismSweep({ opacity = 0.6, className = "" }: { opacity?: number; className?: string }) {
  return (
    <span className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <span
        className="cosmetic-sweep absolute inset-y-0 w-1/2 -skew-x-12"
        style={{ backgroundImage: PRISM_BAND, mixBlendMode: "screen", opacity }}
      />
    </span>
  );
}
