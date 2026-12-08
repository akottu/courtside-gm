import type { ReactNode } from "react";
import { HEADERS } from "@/domain/progression/premiumCosmetics";

/**
 * A GM's header (src/domain/progression/premiumCosmetics) behind what's
 * inside it: their profile's name row, or a swatch in the locker. Moving
 * headers drift; the Spotlight has a light sweep across. With no header it
 * lays the children out as they are.
 */
export default function HeaderBanner({
  header,
  className = "",
  children,
}: {
  /** The header id (HEADERS), or nothing for no banner. */
  header?: string | null;
  className?: string;
  children?: ReactNode;
}) {
  const h = header ? HEADERS[header] : undefined;
  if (!h) return <div className={className}>{children}</div>;
  return (
    <div className="relative overflow-hidden rounded-2xl">
      <div
        className={`pointer-events-none absolute inset-0 ${h.flow ? "cosmetic-flow" : ""}`}
        style={{ backgroundImage: h.css }}
        aria-hidden
      />
      {h.sweep && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div className="cosmetic-sweep absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
        </div>
      )}
      {/* Dark on the left, where the name sits. */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/60 via-black/25 to-transparent"
        aria-hidden
      />
      <div className={`relative ${className}`}>{children}</div>
    </div>
  );
}
