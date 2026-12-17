"use client";

import { useState } from "react";
import NetAdjustment from "@/components/ui/NetAdjustment";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import TierRating from "@/components/ui/TierRating";
import { CHEMISTRY, OUT_OF_POSITION, type Adjustment } from "@/domain/draft/adjustments";
import { jerseyNumber, type RosterEntry } from "@/domain/types";
import NoteChip, { type PlayerNote } from "./NoteChip";
import { kitSeason } from "@/domain/players/jerseyEras";
import SeatCardZoom from "./SeatCardZoom";

/**
 * One seat of a lineup as a card standing at its spot on the court (SeatCourt): his position (top left) and price
 * (top right), the jersey, the name, the rating and the net of his adjustments (tap for which), its outline red
 * when he's out of position, green with chemistry, yellow with both. Small on a phone (the last name only), a little
 * bigger from md up. Tap him for his full card (SeatCardZoom), tap that to shrink it back. An open seat is a dashed
 * card with its position; one a pick can go in pulses and places him.
 */
export default function SeatCard({
  entry,
  label,
  index,
  adjustments = [],
  placeable = false,
  placePenalty,
  onPlace,
  noPrice = false,
  showRating = true,
  note,
}: {
  /** Who sits here and what he cost (null: open). */
  entry: Pick<RosterEntry, "player" | "paid"> | null;
  /** The seat's position ("PG", Blacktop's "G"). */
  label: string;
  index: number;
  /** What acts on him (out of position, chemistry, ...): his net, and his card's outline. */
  adjustments?: Adjustment[];
  placeable?: boolean;
  /** Points he'd lose here (shown on the seat while placing). */
  placePenalty?: number;
  onPlace?: (index: number) => void;
  noPrice?: boolean;
  showRating?: boolean;
  note?: PlayerNote;
}) {
  // His full card, blown up (a tap on him).
  const [zoomed, setZoomed] = useState(false);

  const size = "w-16 md:w-24";
  if (!entry) {
    const open = "flex aspect-[4/5] flex-col items-center justify-center rounded-xl border-2 border-dashed";
    return placeable ? (
      <button
        onClick={() => onPlace?.(index)}
        className={`${open} ${size} animate-pulse border-brand-400 bg-brand-500/20 text-brand-200 transition hover:bg-brand-500/30`}
      >
        <span className="text-sm font-black md:text-base">{label}</span>
        <span className="text-4xs font-bold md:text-3xs">Place here</span>
        {placePenalty ? <span className="text-4xs font-bold text-red-300 md:text-3xs">-{placePenalty}</span> : null}
      </button>
    ) : (
      <div className={`${open} ${size} border-white/25 bg-black/35 text-white/60 backdrop-blur-sm`}>
        <span className="text-sm font-black md:text-base">{label}</span>
        <span className="text-4xs md:text-3xs">Open</span>
      </div>
    );
  }
  const p = entry.player;
  const last = p.name.split(" ").slice(-1)[0];
  // The outline says what's acting on him: red out of position, green chemistry, yellow both.
  const offPosition = adjustments.some((a) => a.label === OUT_OF_POSITION);
  const chemistry = adjustments.some((a) => a.label === CHEMISTRY);
  const outline =
    offPosition && chemistry
      ? "border-yellow-400/80"
      : offPosition
        ? "border-red-500/80"
        : chemistry
          ? "border-emerald-400/70"
          : "border-white/15";
  const corner = "absolute -top-1.5 rounded-md bg-black/80 px-1 py-px text-4xs font-bold md:text-3xs";
  // The rating and the net side by side, the same size on the same line.
  const figure = "font-mono text-2xs font-bold leading-none md:text-xs";
  return (
    <div
      className={`relative flex flex-col items-center rounded-xl border bg-neutral-950/80 px-1 pb-1.5 pt-1.5 backdrop-blur-sm ${size} ${outline}`}
    >
      <span className={`${corner} -left-1.5 text-white`}>{label}</span>
      {!noPrice && <span className={`${corner} -right-1.5 font-mono text-brand-400`}>${entry.paid}</span>}
      <button
        onClick={() => setZoomed(true)}
        aria-label={`${p.name}: see his full card`}
        className="flex w-full cursor-zoom-in flex-col items-center"
      >
        <PlayerSilhouette
          teams={p.teams}
          season={kitSeason(p)}
          number={jerseyNumber(p)}
          name={p.name}
          className="h-9 w-9 md:h-12 md:w-12"
        />
        <span className="mt-0.5 w-full truncate text-center text-3xs font-bold leading-tight text-white md:hidden">
          {last}
        </span>
        <span className="mt-0.5 line-clamp-2 hidden w-full text-center text-2xs font-bold leading-tight text-white md:block">
          {p.name}
        </span>
      </button>
      {note && (
        <span className="mt-0.5 hidden md:block">
          <NoteChip note={note} />
        </span>
      )}
      {showRating && (
        <span className="mt-1 flex w-full items-baseline justify-center gap-2">
          <TierRating rating={p.rating} shown={p.rating} className={figure} />
          {adjustments.length > 0 && <NetAdjustment items={adjustments} className={figure} />}
        </span>
      )}
      {zoomed && (
        <SeatCardZoom
          entry={entry}
          label={label}
          adjustments={adjustments}
          noPrice={noPrice}
          showRating={showRating}
          note={note}
          onClose={() => setZoomed(false)}
        />
      )}
    </div>
  );
}
