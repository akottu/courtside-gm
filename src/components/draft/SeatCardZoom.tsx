"use client";

import { useId } from "react";
import Modal from "@/components/ui/Modal";
import NetAdjustment from "@/components/ui/NetAdjustment";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import TierRating from "@/components/ui/TierRating";
import { TraitNote } from "@/components/ui/TraitChip";
import { tierBorder } from "@/components/ui/tierStyle";
import type { Adjustment } from "@/domain/draft/adjustments";
import { kitSeason } from "@/domain/players/jerseyEras";
import { jerseyNumber, playerLine, type RosterEntry } from "@/domain/types";
import NoteChip, { type PlayerNote } from "./NoteChip";

// The card's fill inside its metal border (as PlayerCard's full card).
const CARD_FILL = "linear-gradient(to bottom, #171717, #0a0a0a)";

/**
 * A seat card blown up (tap a SeatCard): the same player as a full card, every one the same size whoever he is.
 * His position and price in the corners, a big jersey, his name, position, season or era and team, the rating and
 * the net of his adjustments (tap it for which), his accolades and X-Factor. A tap anywhere on it, outside it, or
 * Escape shrinks it back.
 */
export default function SeatCardZoom({
  entry,
  label,
  adjustments,
  noPrice,
  showRating,
  note,
  onClose,
}: {
  entry: Pick<RosterEntry, "player" | "paid">;
  label: string;
  adjustments: Adjustment[];
  noPrice: boolean;
  showRating: boolean;
  note?: PlayerNote;
  onClose: () => void;
}) {
  const p = entry.player;
  const titleId = useId();
  const border = showRating ? tierBorder(p.rating, CARD_FILL, true) : null;
  const corner = "absolute top-3 rounded-lg bg-black/70 px-2 py-1 text-sm font-bold";
  return (
    <Modal labelledBy={titleId} onClose={onClose} className="!w-fit !max-w-none">
      <div
        onClick={onClose}
        className={`relative flex h-[28rem] w-72 cursor-zoom-out flex-col items-center overflow-hidden rounded-3xl border-2 bg-gradient-to-b from-neutral-900 to-neutral-950 px-5 pb-4 pt-12 text-center ${
          border ? border.className : "border-neutral-700"
        }`}
        style={border?.style}
      >
        <span className={`${corner} left-3 text-white`}>{label}</span>
        {!noPrice && <span className={`${corner} right-3 font-mono text-brand-400`}>${entry.paid}</span>}
        <PlayerSilhouette
          teams={p.teams}
          season={kitSeason(p)}
          number={jerseyNumber(p)}
          name={p.name}
          className="h-28 w-28 shrink-0"
        />
        <h2 id={titleId} className="mt-3 line-clamp-2 text-xl font-extrabold leading-tight text-white">
          {p.name}
        </h2>
        <p className="mt-1 text-sm text-neutral-400">{playerLine(p)}</p>
        {showRating && (
          <p className="mt-3 flex items-baseline justify-center gap-3">
            <TierRating rating={p.rating} shown={p.rating} className="font-mono text-4xl font-black leading-none" />
            {adjustments.length > 0 && (
              // Its own tap: the breakdown, not shrinking the card.
              <span onClick={(e) => e.stopPropagation()}>
                <NetAdjustment items={adjustments} className="font-mono text-2xl font-black leading-none" />
              </span>
            )}
          </p>
        )}
        {note && (
          <span className="mt-2">
            <NoteChip note={note} />
          </span>
        )}
        {p.accolades.length > 0 && (
          <ul className="mt-3 flex max-h-16 flex-wrap justify-center gap-1.5 overflow-hidden">
            {p.accolades.map((a) => (
              <li
                key={a}
                className="rounded-full border border-brand-500/30 bg-brand-500/10 px-2.5 py-0.5 text-xs font-medium text-brand-300"
              >
                {a}
              </li>
            ))}
          </ul>
        )}
        <TraitNote playerId={p.id} className="mt-3 w-full text-left" />
        <p className="mt-auto pt-2 text-3xs uppercase tracking-widest text-neutral-600">Tap to shrink</p>
      </div>
    </Modal>
  );
}
