import type { ReactNode } from "react";
import CourtArt from "./CourtArt";
import { courtLook, type CourtLook } from "@/domain/progression/courtStyles";
import { contrast, firstHex, floorBase } from "@/domain/progression/courtPaint";
import { splitTier } from "@/domain/progression/cosmeticTiers";

/** A light floor (white shows on it less than black does) needs a deeper wash for the roster's text to read. */
const lightFloor = (look: CourtLook) => {
  const f = floorBase(look);
  return contrast("#FFFFFF", f) < contrast("#0A0A0A", f);
};

/**
 * A GM's court (src/domain/progression/courtStyles) drawn behind what's
 * inside it: a half court at its true shape (CourtArt), never shorter than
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
  className = "",
  frame,
  bench,
  floorClass,
  children,
}: {
  /** The court id (COURTS) with its tier ("BOS", "BOS@3": withTier), or nothing for a plain background. */
  court?: string | null;
  className?: string;
  /** The card this court fills (its rounding, border, padding); see above. */
  frame?: string;
  /** The players off the court, on the bench under it. */
  bench?: ReactNode;
  /** The floor's height, in place of the half court (50:47): for a court that must match something beside it. */
  floorClass?: string;
  children: ReactNode;
}) {
  const worn = splitTier(court);
  const c = courtLook(worn.id, worn.tier);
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
      <CourtArt look={c} />
      {/* Light floors need a deeper wash for the roster's text to read. */}
      <div
        className={`pointer-events-none absolute inset-0 ${lightFloor(c) ? "bg-neutral-950/55" : "bg-neutral-950/30"}`}
        aria-hidden
      />
      {/* At least a half court tall (50:47), the roster centered on it, inside the boundary: clear of the city
          band (14px at the baseline, 6px elsewhere) and the lines. */}
      <div className={`relative grid grid-cols-1 ${frame ? "px-1.5 pb-3 pt-4" : ""}`}>
        <div className={`col-start-1 row-start-1 ${floorClass ?? "aspect-[50/47]"}`} aria-hidden />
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

/** The bench under a court: in its lane's color, edged in its band's. Always just "Bench", whatever the court. */
function CourtBench({ court, className, children }: { court?: CourtLook; className: string; children: ReactNode }) {
  return (
    <div
      className={`on-court relative mt-3 overflow-hidden rounded-2xl border-t-4 px-3 pb-3 pt-2 ${court ? "" : "border-neutral-800 bg-neutral-900/50"}`}
      style={
        court
          ? {
              borderColor: court.keyEdge ?? court.apron.color,
              background: `linear-gradient(180deg, ${firstHex(court.key, court.apron.color)}, ${court.apron.color})`,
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
  const worn = splitTier(court);
  return (
    <CourtBench court={courtLook(worn.id, worn.tier)} className={className}>
      {children}
    </CourtBench>
  );
}
