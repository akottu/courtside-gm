"use client";

import { useState } from "react";
import NetAdjustment from "@/components/ui/NetAdjustment";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import TierRating from "@/components/ui/TierRating";
import type { Adjustment } from "@/domain/draft/adjustments";
import { jerseyNumber, nameLines, type RosterEntry } from "@/domain/types";
import NoteChip, { type PlayerNote } from "./NoteChip";
import { kitSeason } from "@/domain/players/jerseyEras";
import SeatCardZoom from "./SeatCardZoom";
import { surname } from "@/domain/players/names";

/**
 * One seat of a lineup as a card standing at its spot on the court (SeatCourt): his position (top left) and price
 * (top right), the jersey, the name, the rating, and the net of his adjustments in a chip on the middle of the
 * bottom edge (tap for which). The Star (⭐) and Co-Stars (🌟) wear a gold ring and their star on the middle of the
 * top edge; that's all the card says of a player's weight (×2, ×1.5, ×1...), which his full card spells out, so the
 * card stays short. Any other note (Stock Market's ▲ +3) sits under his name from md up. Small on a phone
 * (the last name only), a little bigger from md up, with a line for his first name and one for the rest, so every
 * card is the same size whatever his name; bigger again from lg up, where the court is wide and a small card gets
 * lost on it. Tap him for his full card (SeatCardZoom), tap that to shrink it back. An open seat is a dashed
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
  /** What acts on him (out of position, chemistry, ...): his net, tap for which. */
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

  const size = "w-16 md:w-24 lg:w-32";
  if (!entry) {
    const open = "flex aspect-[4/5] flex-col items-center justify-center rounded-xl border-2 border-dashed";
    return placeable ? (
      <button
        onClick={() => onPlace?.(index)}
        className={`${open} ${size} animate-pulse border-brand-400 bg-brand-500/20 text-brand-200 transition hover:bg-brand-500/30`}
      >
        <span className="font-badge text-sm md:text-base lg:text-lg">{label}</span>
        <span className="text-4xs font-bold md:text-3xs lg:text-2xs">Place here</span>
        {placePenalty ? (
          <span className="text-4xs font-bold text-red-300 md:text-3xs lg:text-2xs">-{placePenalty}</span>
        ) : null}
      </button>
    ) : (
      <div className={`${open} ${size} border-white/25 bg-black/35 text-white/60 backdrop-blur-sm`}>
        <span className="font-badge text-sm md:text-base lg:text-lg">{label}</span>
        <span className="text-4xs md:text-3xs lg:text-2xs">Open</span>
      </div>
    );
  }
  const p = entry.player;
  const last = surname(p.name);
  const { first, rest } = nameLines(p.name);
  const corner =
    "absolute -top-1.5 rounded-md bg-black/80 px-1 py-px text-4xs font-bold md:text-3xs lg:-top-2 lg:text-2xs";
  // The rating, and the net in the chip under it, the same size.
  const figure = "font-rating text-2xs font-bold leading-none md:text-xs lg:text-sm";
  // A weight note ("⭐ ×2", "🌟 ×1.5", "×1") is the star on the top edge alone; the Star and Co-Stars are the ones
  // with a star in theirs.
  const weight = !!note && note.text.includes("×");
  const role = note?.text.includes("⭐") ? "star" : note?.text.includes("🌟") ? "costar" : null;
  const ring = role === "star" ? "ring-2 ring-brand-400" : role === "costar" ? "ring-1 ring-brand-400/60" : "";
  return (
    <div
      className={`relative flex flex-col items-center rounded-xl border border-white/15 bg-neutral-950/80 px-1 pb-2.5 pt-1.5 backdrop-blur-sm lg:pb-3 ${ring} ${size}`}
    >
      <span className={`${corner} -left-1.5 font-badge text-white`}>{label}</span>
      {role && (
        <span
          aria-label={role === "star" ? "Star" : "Co-Star"}
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-xs leading-none drop-shadow md:text-sm lg:-top-3 lg:text-base"
        >
          {/* The emoji themselves, as the roster's legend writes them ("⭐ Star ×2, 🌟 Co-Stars ×1.5"). */}
          {role === "star" ? "⭐" : "🌟"}
        </span>
      )}
      {!noPrice && <span className={`${corner} -right-1.5 font-money text-brand-400`}>${entry.paid}</span>}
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
          className="h-9 w-9 md:h-12 md:w-12 lg:h-16 lg:w-16"
        />
        <span className="mt-0.5 w-full truncate text-center font-player text-2xs leading-tight text-white md:hidden">
          {last}
        </span>
        {/* Always two lines of the same height, first name then the rest; a long one in smaller type to fit. */}
        <span className="mt-0.5 hidden w-full text-center font-player text-white md:block">
          <span className={`block truncate leading-[14px] lg:leading-[18px] ${nameSize(first)}`}>
            {first || "\u00a0"}
          </span>
          <span className={`block truncate leading-[14px] lg:leading-[18px] ${nameSize(rest)}`} title={p.name}>
            {rest}
          </span>
        </span>
      </button>
      {note && !weight && (
        <span className="mt-0.5 hidden md:block">
          <NoteChip note={note} />
        </span>
      )}
      {showRating && (
        <span className="mt-1 flex w-full justify-center">
          <TierRating rating={p.rating} shown={p.rating} className={figure} />
        </span>
      )}
      {showRating && adjustments.length > 0 && (
        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/85 px-1 py-px leading-none lg:-bottom-2.5">
          <NetAdjustment items={adjustments} className={figure} />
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

/** A name line's type size: smaller as it gets longer, so "Gilgeous-Alexander" fits the card. */
function nameSize(line: string): string {
  if (line.length <= 12) return "text-2xs lg:text-sm";
  if (line.length <= 15) return "text-4xs lg:text-xs";
  return "text-[8px] lg:text-2xs";
}
