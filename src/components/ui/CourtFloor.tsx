import type { ReactNode } from "react";
import CourtLines from "./CourtLines";
import { COURTS, type Court, type Floor } from "@/domain/progression/premiumCosmetics";
import { splitTier } from "@/domain/progression/cosmeticTiers";

const LIGHT_FLOORS: ReadonlySet<Floor> = new Set<Floor>(["marble", "cream", "blonde", "grey", "gold"]);

/**
 * A GM's court (src/domain/progression/premiumCosmetics) drawn behind what's
 * inside it: a half court at its true shape (CourtLines), never shorter than
 * one, with the roster centered on it, clear of the city band and the lines.
 * A light wash keeps the roster readable; the rows on it go see-through
 * (`on-court`, PlayerCard) so the floor shows. With no court it draws nothing
 * and lays the children out as they are.
 *
 * `frame` makes the court a whole card's background (the results' lineup
 * cards): the classes of the card it fills, court or not. Without it the court
 * is a panel of its own (the draft's roster columns, the profile).
 *
 * `bench` (Full GM's 6th man on) goes under the court, on a bench in the
 * court's colors with its name: the court holds the starting five.
 */
export default function CourtFloor({
  court,
  initials,
  className = "",
  frame,
  bench,
  children,
}: {
  /** The court id (COURTS) with its tier ("BOS", "BOS@3": withTier), or nothing for a plain background. */
  court?: string | null;
  /** In the center circle. */
  initials?: string;
  className?: string;
  /** The card this court fills (its rounding, border, padding); see above. */
  frame?: string;
  /** The players off the court, on the bench under it. */
  bench?: ReactNode;
  children: ReactNode;
}) {
  const worn = splitTier(court);
  const c = worn.id ? COURTS[worn.id] : undefined;
  if (!c) {
    const body = (
      <>
        <div className={className}>{children}</div>
        {bench && <CourtBench className={className}>{bench}</CourtBench>}
      </>
    );
    return frame ? <div className={frame}>{body}</div> : bench ? <div>{body}</div> : body;
  }
  // As a card (frame), the court is the whole card's background; as a panel, its own rounded box.
  const surface = (
    <div className={`on-court relative overflow-hidden ${frame ?? "rounded-2xl px-4 pb-6 pt-8"}`}>
      <CourtLines court={c} initials={initials} tier={worn.tier} />
      {/* Light floors need a deeper wash for the roster's text to read. */}
      <div
        className={`pointer-events-none absolute inset-0 ${LIGHT_FLOORS.has(c.floor) ? "bg-neutral-950/55" : "bg-neutral-950/30"}`}
        aria-hidden
      />
      {/* At least a half court tall (50:47), the roster centered on it, inside the boundary: clear of the city
          band (14px at the baseline, 6px elsewhere) and the lines. */}
      <div className={`relative grid grid-cols-1 ${frame ? "px-1.5 pb-3 pt-4" : ""}`}>
        <div className="col-start-1 row-start-1 aspect-[50/47]" aria-hidden />
        <div className={`col-start-1 row-start-1 self-center ${className}`}>{children}</div>
      </div>
    </div>
  );
  return bench ? (
    <div className="min-w-0">
      {surface}
      <CourtBench court={c} className={className}>
        {bench}
      </CourtBench>
    </div>
  ) : (
    surface
  );
}

/** The bench under a court: in the court's paint with its trim. Always just "Bench", whatever the court. */
function CourtBench({ court, className, children }: { court?: Court; className: string; children: ReactNode }) {
  return (
    <div
      className={`on-court relative mt-3 overflow-hidden rounded-2xl border-t-4 px-3 pb-3 pt-2 ${court ? "" : "border-neutral-800 bg-neutral-900/50"}`}
      style={
        court
          ? {
              borderColor: court.trim,
              background: `linear-gradient(180deg, ${court.paint}, ${court.apron?.color ?? court.paint})`,
            }
          : undefined
      }
    >
      <div className="pointer-events-none absolute inset-0 bg-neutral-950/45" aria-hidden />
      <p
        className="relative mb-2 text-center text-3xs font-black uppercase tracking-[0.3em]"
        style={{ color: court ? court.lines : undefined }}
      >
        Bench
      </p>
      <div className={`relative ${className || "flex flex-col gap-1.5"}`}>{children}</div>
    </div>
  );
}

/**
 * A court's bench on its own, for a layout that sets it beside the court rather than under it
 * (the Franchise roster on a wide screen). `court` as CourtFloor takes it.
 */
export function Bench({
  court,
  className = "",
  children,
}: {
  court?: string;
  className?: string;
  children: ReactNode;
}) {
  const id = splitTier(court).id;
  return (
    <CourtBench court={id ? COURTS[id] : undefined} className={className}>
      {children}
    </CourtBench>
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
