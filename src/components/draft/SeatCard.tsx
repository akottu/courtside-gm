"use client";

import { useState } from "react";
import NetAdjustment from "@/components/ui/NetAdjustment";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import type { Adjustment } from "@/domain/draft/adjustments";
import { jerseyNumber, nameLines, type RosterEntry } from "@/domain/types";
import NoteChip, { type PlayerNote } from "./NoteChip";
import { kitSeason } from "@/domain/players/jerseyEras";
import SeatCardZoom from "./SeatCardZoom";
import { surname } from "@/domain/players/names";
import { getTier, tierGradient } from "@/domain/players/tiers";
import { netAdjustment } from "@/domain/draft/adjustments";
import type { SeatTag } from "@/domain/draft/seatTag";
import SeatTagMark from "./SeatTagMark";

/**
 * One seat of a lineup as a card standing at its spot on the court (SeatCourt): his position (top left) and price
 * (top right), the jersey, the name, and a bar across the bottom: the rating stamped on his tier's metal in the
 * middle, the mode's tag (src/domain/draft/seatTag) in the left end and the net of his adjustments (tap for which)
 * in the right, both ends one fixed width on the card's own dark, so the rating is always centered. A mode that weights
 * seats (Full GM, The Franchise, One-Man Show) has his weight in the left end when there's no tag for it (×2.0 for the
 * Star, ×1.5 for a Co-Star, ×0.8 for a 6th man; nothing for ×1); the Star and Co-Stars also wear a gold ring. Any other note sits under his name from md up (Stock Market's move is the left end's instead). Small on a phone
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
  tag,
  fill = false,
  slotNote,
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
  /** What the mode says about him, in the plate's bottom-left corner (src/domain/draft/seatTag). */
  tag?: SeatTag | null;
  /** Take its cell's width (a bench grid) rather than the court's fixed card width. */
  fill?: boolean;
  /** What the seat itself is worth, shown on it while it's open (Full GM's "×0.8"). */
  slotNote?: string;
}) {
  // His full card, blown up (a tap on him).
  const [zoomed, setZoomed] = useState(false);

  const size = fill ? "w-full" : "w-16 md:w-24 lg:w-32";
  if (!entry) {
    const open = "flex aspect-[4/5] flex-col items-center justify-center rounded-xl border-2 border-dashed";
    return placeable ? (
      <button
        onClick={() => onPlace?.(index)}
        className={`${open} ${size} animate-pulse border-brand-400 bg-brand-500/20 text-brand-200 transition hover:bg-brand-500/30`}
      >
        <span className="font-badge text-sm md:text-base lg:text-lg">{label}</span>
        {slotNote && <span className="font-num text-4xs md:text-3xs lg:text-2xs">{slotNote}</span>}
        <span className="text-4xs font-bold md:text-3xs lg:text-2xs">Place here</span>
        {placePenalty ? (
          <span className="text-4xs font-bold text-red-300 md:text-3xs lg:text-2xs">-{placePenalty}</span>
        ) : null}
      </button>
    ) : (
      <div className={`${open} ${size} border-white/25 bg-black/35 text-white/60 backdrop-blur-sm`}>
        <span className="font-badge text-sm md:text-base lg:text-lg">{label}</span>
        {slotNote && <span className="font-num text-4xs md:text-3xs lg:text-2xs">{slotNote}</span>}
        <span className="text-4xs md:text-3xs lg:text-2xs">Open</span>
      </div>
    );
  }
  const p = entry.player;
  const last = surname(p.name);
  const { first, rest } = nameLines(p.name);
  const corner =
    "absolute -top-1.5 rounded-md bg-black/80 px-1 py-px text-4xs font-bold md:text-3xs lg:-top-2 lg:text-2xs";
  // A weight note ("⭐ ×2", "🌟 ×1.5", "×0.8", "×1") is the number in the rating bar's left end, when the mode has
  // no tag for him there and it isn't ×1; the Star and Co-Stars are the ones with a star in theirs, and wear a ring.
  const weight = !!note && note.text.includes("×");
  const multiplier = weight ? Number(note.text.match(/×\s*([\d.]+)/)?.[1]) : NaN;
  const weightShown = Number.isFinite(multiplier) && multiplier !== 1 ? weightLabel(multiplier) : null;
  const role = note?.text.includes("⭐") ? "star" : note?.text.includes("🌟") ? "costar" : null;
  const ring = role === "star" ? "ring-2 ring-brand-400" : role === "costar" ? "ring-1 ring-brand-400/60" : "";
  // A plate end: the whole end in the card's dark, its mark centered.
  const end =
    "flex items-center justify-center bg-neutral-900 font-rating text-[10px] leading-none md:text-xs lg:text-base";
  return (
    <div
      className={`relative flex flex-col items-center rounded-xl border border-white/15 bg-neutral-950/80 pt-1.5 backdrop-blur-sm ${showRating ? "" : "pb-2.5 lg:pb-3"} ${ring} ${size}`}
    >
      <span className={`${corner} -left-1.5 font-badge text-white`}>{label}</span>
      {!noPrice && <span className={`${corner} -right-1.5 font-money text-brand-400`}>${entry.paid}</span>}
      <button
        onClick={() => setZoomed(true)}
        aria-label={`${p.name}: see his full card`}
        className="flex w-full cursor-zoom-in flex-col items-center px-1"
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
      {note && !weight && tag?.kind !== "market" && (
        <span className="mt-0.5 hidden md:block">
          <NoteChip note={note} />
        </span>
      )}
      {showRating && (
        <span
          className={`mt-1 grid w-full overflow-hidden rounded-b-[11px] ${
            // A bench card's width follows its cell, so its ends are a share of it.
            fill
              ? "grid-cols-[24%_1fr_24%]"
              : "grid-cols-[20px_1fr_20px] md:grid-cols-[26px_1fr_26px] lg:grid-cols-[34px_1fr_34px]"
          }`}
          // Behind the ends, the metal's first and last colors, so their rounded inner corners meet the middle's edges.
          style={{ backgroundImage: metalEdges(getTier(p.rating).stops) }}
        >
          {/* Two dark ends of one fixed width bulge into the metal, their inner corners
              rounded alike top and bottom: the mode's tag in the left, the net in the right. The rating always sits
              in the middle; a wider number gets smaller type, never a wider end. */}
          <span className={`${end} rounded-r-lg`}>
            {/* A mode's own tag wins; a weight wins over an any-mode one (a coin flip, a free player). */}
            {tag && (!weightShown || tag.kind === "star") ? (
              <SeatTagMark tag={tag} />
            ) : (
              weightShown && (
                <span
                  aria-label={`Counts ${weightShown} in the power`}
                  className={`font-num font-bold ${role ? "text-brand-400" : "text-neutral-200"} ${
                    weightShown.length > 3 ? "text-[8px] md:text-[10px] lg:text-sm" : ""
                  }`}
                >
                  {weightShown}
                </span>
              )
            )}
          </span>
          {/* The whole metal in the middle, so every rating shows its full shine. */}
          <span
            style={{ backgroundImage: tierGradient(getTier(p.rating)) }}
            className="py-0.5 text-center font-rating text-lg leading-none text-neutral-950 [text-shadow:0_1px_0_rgb(255_255_255/0.35)] md:text-2xl lg:py-1 lg:text-3xl"
          >
            {p.rating}
          </span>
          <span className={`${end} rounded-l-lg`}>
            {adjustments.length > 0 && (
              <NetAdjustment
                items={adjustments}
                face="font-rating"
                className={wideNet(adjustments) ? "text-[8px] md:text-[10px] lg:text-sm" : ""}
              />
            )}
          </span>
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

/** The bar behind its ends: the metal's first color on the left half, its last on the right. */
function metalEdges(stops: readonly string[]): string {
  return `linear-gradient(90deg, ${stops[0]} 50%, ${stops[stops.length - 1]} 50%)`;
}

/** A weight as the bar's left end shows it: at least one decimal ("×2.0", "×1.5", "×0.8", "×0.25"). */
export function weightLabel(multiplier: number): string {
  const n = +multiplier.toFixed(2);
  return `×${Number.isInteger(n * 10) ? n.toFixed(1) : n}`;
}

/** A net of two digits or more (−10), which gets smaller type to fit the plate's end. */
const wideNet = (items: Adjustment[]) => Math.abs(netAdjustment(items)) >= 10;
