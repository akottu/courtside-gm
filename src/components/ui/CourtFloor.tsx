import type { ReactNode } from "react";
import CourtLines from "./CourtLines";
import { COURTS } from "@/domain/progression/premiumCosmetics";

/**
 * A GM's court (src/domain/progression/premiumCosmetics) drawn behind what's
 * inside it: a floor seen end to end, a lane at the top and bottom, the
 * half-court line through the middle and the center circle with their
 * initials. A dark wash keeps the roster on top readable. With no court it
 * draws nothing and lays the children out as they are.
 */
export default function CourtFloor({
  court,
  initials,
  className = "",
  children,
}: {
  /** The court id (COURTS), or nothing for a plain background. */
  court?: string | null;
  /** In the center circle. */
  initials?: string;
  className?: string;
  children: ReactNode;
}) {
  const c = court ? COURTS[court] : undefined;
  if (!c) return <div className={className}>{children}</div>;
  return (
    <div className="relative overflow-hidden rounded-2xl p-2.5">
      <CourtLines court={c} initials={initials} />
      <div className="pointer-events-none absolute inset-0 bg-neutral-950/50" aria-hidden />
      <div className={`relative ${className}`}>{children}</div>
    </div>
  );
}

/** "Anish Kottu" -> "AK". */
export function courtInitials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return parts.length
    ? parts
        .slice(0, 2)
        .map((p) => p[0]!.toUpperCase())
        .join("")
    : "GM";
}
