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
import { EmojiIcon } from "@/components/ui/Icon";
import { useTrait } from "@/components/ui/TraitChip";
import { withoutEmoji } from "@/domain/site/plainText";

/**
 * One seat of a lineup as a card standing at its spot on the court (SeatCourt): his position (top left) and price
 * (top right), the jersey, the name, and a plate across the bottom in his tier's metal with the rating stamped in
 * the middle, the net of his adjustments (tap for which) in its bottom-right corner, and in its bottom-left corner
 * whatever the mode says about him: its short note (his weight ×2, Stock Market's ▲3), else his X-Factor trait, else
 * the pick he went at. Both corners keep their room when empty, so the rating is always centered. The Star (⭐) and Co-Stars (🌟) wear a gold ring and their star on the middle of the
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
  pick,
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
  /** The pick he went at on the board (1 for the first player up), for the plate's left corner. */
  pick?: number;
}) {
  // His full card, blown up (a tap on him).
  const [zoomed, setZoomed] = useState(false);
  const trait = useTrait(entry?.player.id ?? -1);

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
  // A weight note ("⭐ ×2", "🌟 ×1.5", "×1") is the star on the top edge alone; the Star and Co-Stars are the ones
  // with a star in theirs.
  const weight = !!note && note.text.includes("×");
  const role = note?.text.includes("⭐") ? "star" : note?.text.includes("🌟") ? "costar" : null;
  const ring = role === "star" ? "ring-2 ring-brand-400" : role === "costar" ? "ring-1 ring-brand-400/60" : "";
  // The plate's left corner: the mode's note if it's short enough to fit, else his trait, else his pick.
  const short = note ? plateNote(note) : null;
  const tagBox = short ? (
    <span className={short.className}>{short.text}</span>
  ) : trait ? (
    <span title={`${trait.name} (${trait.chance}% each game): ${trait.text}`} aria-label={`X-Factor: ${trait.name}`}>
      <EmojiIcon emoji={trait.emoji} className={trait.kind === "buff" ? "text-emerald-300" : "text-red-300"} />
    </span>
  ) : pick ? (
    <span className="text-neutral-300" title={`Pick ${pick}`}>
      #{pick}
    </span>
  ) : null;
  return (
    <div
      className={`relative flex flex-col items-center rounded-xl border border-white/15 bg-neutral-950/80 pt-1.5 backdrop-blur-sm ${showRating ? "" : "pb-2.5 lg:pb-3"} ${ring} ${size}`}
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
      {note && !weight && !(showRating && short) && (
        <span className="mt-0.5 hidden md:block">
          <NoteChip note={note} />
        </span>
      )}
      {showRating && (
        <span
          className="mt-1 grid w-full grid-cols-[1fr_auto_1fr] rounded-b-[11px]"
          style={{ backgroundImage: tierGradient(getTier(p.rating)) }}
        >
          {/* Two equal ends, the mode's tag in the left one and the net in the right, so the rating sits in the middle. */}
          <span className="flex min-w-0 justify-start">
            {tagBox && (
              // A dark box filling the plate's bottom-left corner, its corner rounded with the card's.
              <span className="flex items-center rounded-bl-[11px] rounded-tr-md bg-black/80 px-0.5 font-rating text-[10px] leading-none md:px-1 md:text-xs lg:text-base">
                {tagBox}
              </span>
            )}
          </span>
          <span className="py-0.5 font-rating text-lg leading-none text-neutral-950 [text-shadow:0_1px_0_rgb(255_255_255/0.35)] md:text-2xl lg:py-1 lg:text-3xl">
            {p.rating}
          </span>
          <span className="flex min-w-0 justify-end">
            {adjustments.length > 0 && (
              // A dark box filling the plate's bottom-right corner, its corner rounded with the card's.
              <span className="flex items-center rounded-tl-md rounded-br-[11px] bg-black/80 px-0.5 md:px-1">
                <NetAdjustment
                  items={adjustments}
                  face="font-rating"
                  className="text-[10px] leading-none md:text-xs lg:text-base"
                />
              </span>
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

/**
 * A mode's note as the plate's corner tag, if it's short enough to fit there ("×2", "▲3", "±0"), colored by what it
 * says: gold for the Star's weight, green for a rise, red for a fall, dim for a light weight. Longer notes ("signed
 * before") stay a chip under his name.
 */
function plateNote(note: PlayerNote): { text: string; className: string } | null {
  const text = withoutEmoji(note.text)
    .replace(/([▲▼])\s*[+−-]?/, "$1")
    .replace(/\s+/g, "");
  if (text.length > 4) return null;
  const className = text.startsWith("▲")
    ? "text-emerald-400"
    : text.startsWith("▼")
      ? "text-red-400"
      : note.tone === "star" || note.tone === "costar"
        ? "text-brand-400"
        : note.tone === "dim"
          ? "text-neutral-500"
          : "text-neutral-200";
  return { text, className };
}
